import { Injectable, Logger, Inject, OnModuleInit, OnModuleDestroy } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import {
  SQSClient,
  ReceiveMessageCommand,
  DeleteMessageCommand,
  Message,
} from '@aws-sdk/client-sqs';
import { MediaTranscodeStatus } from '@fas/shared';
import { MediaAssetOrmEntity } from '@infrastructure/persistence/postgres/entities/media-asset.orm-entity';
import { MEDIA_STATUS_NOTIFIER, MediaStatusNotifier } from '@domain/ports';

/**
 * OBS-12 (event-driven): consume los eventos "MediaConvert Job State Change"
 * que EventBridge entrega en una cola SQS, y actualiza el asset en cuanto el
 * job termina (READY/FAILED), en lugar de sondear MediaConvert cada 30 s.
 *
 * El TranscodePollerService se mantiene como reconciliación de respaldo con un
 * intervalo largo, por si un evento se pierde (SQS es "al menos una vez" y la
 * entrega por EventBridge es best-effort).
 *
 * Es TOLERANTE A INFRA AUSENTE: si no hay MEDIACONVERT_EVENTS_QUEUE_URL, el
 * worker no arranca (en local o donde la cola no exista, sigue el poller).
 * Idempotente: procesar dos veces el mismo evento no cambia el resultado.
 */
@Injectable()
export class MediaConvertEventsWorker implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(MediaConvertEventsWorker.name);
  private readonly queueUrl?: string;
  private readonly client?: SQSClient;
  private running = false;
  private stopped = false;

  constructor(
    private readonly config: ConfigService,
    @InjectRepository(MediaAssetOrmEntity)
    private readonly repo: Repository<MediaAssetOrmEntity>,
    @Inject(MEDIA_STATUS_NOTIFIER)
    private readonly notifier: MediaStatusNotifier,
  ) {
    this.queueUrl = this.config.get<string>('MEDIACONVERT_EVENTS_QUEUE_URL');
    if (this.queueUrl) {
      this.client = new SQSClient({
        region: this.config.get('AWS_REGION', 'eu-west-3'),
        credentials: {
          accessKeyId:
            this.config.get('AWS_S3_ACCESS_KEY_ID') || this.config.get('AWS_ACCESS_KEY_ID', ''),
          secretAccessKey:
            this.config.get('AWS_S3_SECRET_ACCESS_KEY') ||
            this.config.get('AWS_SECRET_ACCESS_KEY', ''),
        },
      });
    }
  }

  onModuleInit() {
    if (!this.client || !this.queueUrl) {
      this.logger.warn(
        'MEDIACONVERT_EVENTS_QUEUE_URL no configurado: worker de eventos MediaConvert ' +
          'desactivado (el TranscodePollerService sigue como respaldo).',
      );
      return;
    }
    this.logger.log('MediaConvert events worker started (SQS long-polling)');
    void this.loop();
  }

  async onModuleDestroy() {
    this.stopped = true;
  }

  /** Bucle de long-polling. Una sola iteración concurrente a la vez. */
  private async loop(): Promise<void> {
    if (this.running) return;
    this.running = true;
    while (!this.stopped) {
      try {
        const res = await this.client!.send(
          new ReceiveMessageCommand({
            QueueUrl: this.queueUrl!,
            MaxNumberOfMessages: 10,
            WaitTimeSeconds: 20, // long-polling: no busy-wait
            VisibilityTimeout: 30,
          }),
        );
        for (const msg of res.Messages ?? []) {
          await this.handleMessage(msg).catch((err) =>
            this.logger.warn(`Error procesando evento MediaConvert: ${err.message}`),
          );
        }
      } catch (err: any) {
        if (this.stopped) break;
        this.logger.warn(`SQS receive falló: ${err.message}`);
        await this.sleep(5000); // backoff ante fallo transitorio
      }
    }
  }

  private async handleMessage(msg: Message): Promise<void> {
    if (!msg.Body) return;
    const jobId = this.parseJobId(msg.Body);
    const status = this.parseStatus(msg.Body);

    if (jobId && status) {
      const asset = await this.repo.findOne({ where: { transcodeJobId: jobId } });
      if (!asset) {
        this.logger.warn(`Evento MediaConvert para job ${jobId} sin asset asociado; se descarta`);
      } else if (status !== asset.transcodeStatus) {
        asset.transcodeStatus = status;
        await this.repo.save(asset);
        this.logger.log(`Asset ${asset.id} transcode → ${status} (job ${jobId}, evento)`);
        void this.notifier.notifyStatus({
          mediaAssetId: asset.id,
          ownerType: asset.ownerType,
          ownerId: asset.ownerId,
          status: asset.status,
          avStatus: asset.avStatus,
          transcodeStatus: asset.transcodeStatus,
          kind: asset.kind,
        });
      }
    }

    // Siempre se borra: un evento que no mapea a un asset (o ya aplicado) no
    // debe quedar reciclándose; la DLQ captura los que fallan de verdad.
    await this.client!.send(
      new DeleteMessageCommand({ QueueUrl: this.queueUrl!, ReceiptHandle: msg.ReceiptHandle! }),
    );
  }

  /**
   * Extrae el jobId del evento de EventBridge (detail.jobId). Soporta tanto el
   * evento crudo como uno envuelto por SNS (Message con el JSON embebido).
   */
  private parseJobId(body: string): string | undefined {
    const detail = this.parseDetail(body);
    return detail?.jobId;
  }

  private parseStatus(body: string): MediaTranscodeStatus | undefined {
    const raw = this.parseDetail(body)?.status;
    switch (raw) {
      case 'COMPLETE':
        return MediaTranscodeStatus.READY;
      case 'ERROR':
      case 'CANCELED':
        return MediaTranscodeStatus.FAILED;
      default:
        return undefined; // estados intermedios: no cambian nada
    }
  }

  private parseDetail(body: string): { jobId?: string; status?: string } | undefined {
    try {
      let parsed = JSON.parse(body);
      // Si vino envuelto por SNS, el evento real está en .Message.
      if (typeof parsed.Message === 'string') parsed = JSON.parse(parsed.Message);
      return parsed.detail ?? undefined;
    } catch {
      return undefined;
    }
  }

  private sleep(ms: number): Promise<void> {
    return new Promise((r) => setTimeout(r, ms));
  }
}
