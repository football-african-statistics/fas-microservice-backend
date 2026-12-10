import { Injectable, Logger, OnModuleInit, OnModuleDestroy } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import {
  SQSClient,
  ReceiveMessageCommand,
  DeleteMessageCommand,
  ChangeMessageVisibilityCommand,
  Message,
} from '@aws-sdk/client-sqs';
import { AvResultService } from '@application/services/av-result.service';

/**
 * OBS-13 (event-driven): consume los eventos de fin de escaneo que la Lambda
 * ClamAV publica en SQS tras etiquetar cada objeto, y aplica el veredicto al
 * asset al instante (CLEAN → dispara transcode; INFECTED/ERROR → bloquea), en
 * lugar de sondear la tag `av-status` de S3.
 *
 * El AvScanPollerService se mantiene como reconciliación de respaldo (60 s).
 * Tolerante a infra ausente: sin AV_SCAN_EVENTS_QUEUE_URL el worker no arranca.
 * Idempotente (SQS es "al menos una vez"): AvResultService ignora reaplicar el
 * mismo veredicto.
 *
 * Formato del mensaje (lo produce infra/av-lambda/handler.py):
 *   { "type":"av-scan-completed", "bucket","key","avStatus","avSignature" }
 */
@Injectable()
export class AvScanEventsWorker implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(AvScanEventsWorker.name);
  private readonly queueUrl?: string;
  private readonly client?: SQSClient;
  private running = false;
  private stopped = false;

  constructor(
    private readonly config: ConfigService,
    private readonly avResult: AvResultService,
  ) {
    const consumerEnabled =
      String(this.config.get('AV_SCAN_EVENTS_CONSUMER_ENABLED', 'false')).toLowerCase() === 'true';
    this.queueUrl = consumerEnabled
      ? this.config.get<string>('AV_SCAN_EVENTS_QUEUE_URL')
      : undefined;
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
      this.logger.log(
        'AV scan events consumer disabled (set AV_SCAN_EVENTS_CONSUMER_ENABLED=true ' +
          'to enable it); the AvScanPollerService remains as fallback.',
      );
      return;
    }
    this.logger.log('AV scan events worker started (SQS long-polling)');
    void this.loop();
  }

  async onModuleDestroy() {
    this.stopped = true;
  }

  private async loop(): Promise<void> {
    if (this.running) return;
    this.running = true;
    while (!this.stopped) {
      try {
        const res = await this.client!.send(
          new ReceiveMessageCommand({
            QueueUrl: this.queueUrl!,
            MaxNumberOfMessages: 10,
            WaitTimeSeconds: 20,
            VisibilityTimeout: 60, // margen por si el CLEAN arranca un transcode
          }),
        );
        for (const msg of res.Messages ?? []) {
          await this.handleMessage(msg).catch((err) =>
            this.logger.warn(`Error procesando evento AV: ${err.message}`),
          );
        }
      } catch (err: any) {
        if (this.stopped) break;
        this.logger.warn(`SQS receive falló: ${err.message}`);
        await this.sleep(5000);
      }
    }
  }

  private async handleMessage(msg: Message): Promise<void> {
    if (!msg.Body) return;
    const ev = this.parse(msg.Body);
    if (
      ev?.key &&
      (ev.avStatus === 'CLEAN' || ev.avStatus === 'INFECTED' || ev.avStatus === 'ERROR')
    ) {
      const applied = await this.avResult.applyByKey(ev.key, ev.avStatus, ev.avSignature);
      if (!applied) {
        // Do not delete an event that this environment could not apply: it may
        // belong to another environment sharing the queue (or arrive before
        // the document row is visible). Let SQS retry and eventually DLQ it.
        this.logger.warn(`Evento AV sin destino para key ${ev.key}; se deja para reintento`);
        await this.client!.send(
          new ChangeMessageVisibilityCommand({
            QueueUrl: this.queueUrl!,
            ReceiptHandle: msg.ReceiptHandle!,
            VisibilityTimeout: 5,
          }),
        );
        return;
      }
    } else {
      this.logger.warn(`Evento AV ignorado (formato inesperado): ${msg.Body.slice(0, 200)}`);
      return;
    }
    await this.client!.send(
      new DeleteMessageCommand({ QueueUrl: this.queueUrl!, ReceiptHandle: msg.ReceiptHandle! }),
    );
  }

  private parse(
    body: string,
  ): { key?: string; avStatus?: string; avSignature?: string } | undefined {
    try {
      let parsed = JSON.parse(body);
      // Soporta envoltura SNS por si en el futuro se enruta vía tópico.
      if (typeof parsed.Message === 'string') parsed = JSON.parse(parsed.Message);
      return parsed;
    } catch {
      return undefined;
    }
  }

  private sleep(ms: number): Promise<void> {
    return new Promise((r) => setTimeout(r, ms));
  }
}
