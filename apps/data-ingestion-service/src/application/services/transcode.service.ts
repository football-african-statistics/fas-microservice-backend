import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { MediaConvertClient, CreateJobCommand, GetJobCommand } from '@aws-sdk/client-mediaconvert';
import { MediaTranscodeStatus } from '@fas/shared';

export interface TranscodeStartResult {
  jobId: string;
  /** Prefijo S3/CDN que agrupa el manifest y los segmentos HLS. */
  playbackPrefix: string;
  /** Clave S3/CDN del manifest HLS (.m3u8). */
  playbackKey: string;
}

/**
 * Dispara y consulta jobs de AWS MediaConvert para transcodificar un MP4 crudo
 * a HLS con múltiples renditions (ABR), hacia un prefijo S3 privado.
 *
 * Es TOLERANTE A INFRA AUSENTE: si no hay endpoint/rol configurados, los
 * métodos lanzan un error explícito (capturable) en vez de romper el arranque.
 * Comprueba isConfigured() antes de invocar en flujos opcionales.
 *
 * Requiere env: MEDIACONVERT_ENDPOINT, MEDIACONVERT_ROLE_ARN,
 * (opcional) MEDIACONVERT_QUEUE_ARN, S3_BUCKET, AWS_REGION, credenciales S3.
 */
@Injectable()
export class TranscodeService {
  private readonly logger = new Logger(TranscodeService.name);
  private readonly client?: MediaConvertClient;
  private readonly endpoint?: string;
  private readonly roleArn?: string;
  private readonly queueArn?: string;
  private readonly bucket: string;
  // Marca de agua (logo FAS) quemada en el video durante el transcode.
  private readonly watermarkKey?: string;
  private readonly watermarkOpacity: number;
  private readonly watermarkPosition: string; // 'top-right' | 'top-left' | 'bottom-right' | 'bottom-left'

  constructor(private readonly config: ConfigService) {
    this.endpoint = this.config.get('MEDIACONVERT_ENDPOINT');
    this.roleArn = this.config.get('MEDIACONVERT_ROLE_ARN');
    this.queueArn = this.config.get('MEDIACONVERT_QUEUE_ARN');
    this.bucket = this.config.get('S3_BUCKET', 'fas-platform-media');
    // Watermark: activo si hay una key. Por defecto el logo FAS en branding/.
    this.watermarkKey = this.config.get('WATERMARK_S3_KEY', 'branding/fas-watermark.png');
    this.watermarkOpacity = Number(this.config.get('WATERMARK_OPACITY', 50));
    this.watermarkPosition = this.config.get('WATERMARK_POSITION', 'bottom-right');

    if (this.endpoint && this.roleArn) {
      this.client = new MediaConvertClient({
        region: this.config.get('AWS_REGION', 'eu-west-3'),
        endpoint: this.endpoint,
        credentials: {
          accessKeyId:
            this.config.get('AWS_S3_ACCESS_KEY_ID') || this.config.get('AWS_ACCESS_KEY_ID', ''),
          secretAccessKey:
            this.config.get('AWS_S3_SECRET_ACCESS_KEY') ||
            this.config.get('AWS_SECRET_ACCESS_KEY', ''),
        },
      });
    } else {
      this.logger.warn(
        'MediaConvert not configured (MEDIACONVERT_ENDPOINT / MEDIACONVERT_ROLE_ARN missing). ' +
          'Video transcoding is disabled until the infra is provisioned.',
      );
    }
  }

  /** True si hay configuración suficiente para disparar jobs. */
  isConfigured(): boolean {
    return Boolean(this.client && this.roleArn);
  }

  private assertConfigured() {
    if (!this.isConfigured()) {
      throw new Error(
        'MediaConvert not configured. Set MEDIACONVERT_ENDPOINT and MEDIACONVERT_ROLE_ARN.',
      );
    }
  }

  /**
   * Inicia un job HLS ABR (3 renditions: 1080p/720p/480p) para el MP4 en
   * `inputS3Key`. La salida se escribe bajo `<destPrefix>/hls/` en el bucket
   * privado; el manifest maestro queda en `<destPrefix>/hls/index.m3u8`.
   *
   * @param inputS3Key clave S3 del MP4 crudo (p.ej. media/team/<id>/<ts>_match.mp4)
   * @param destPrefix prefijo lógico de salida (p.ej. media/team/<id>/<assetId>)
   */
  async startHlsJob(inputS3Key: string, destPrefix: string): Promise<TranscodeStartResult> {
    this.assertConfigured();

    const cleanPrefix = destPrefix.replace(/\/$/, '');
    const hlsPrefix = `${cleanPrefix}/hls`;
    const inputUri = `s3://${this.bucket}/${inputS3Key}`;
    // Destination termina en `/index` (no en `/`): MediaConvert toma el basename
    // del Destination como nombre base del manifest, así el manifest maestro
    // queda determinista en `<hlsPrefix>/index.m3u8` (en vez de heredar el
    // nombre del archivo de entrada). Las renditions quedan `index_480.m3u8`, etc.
    const outputUri = `s3://${this.bucket}/${hlsPrefix}/index`;

    const command = new CreateJobCommand({
      Role: this.roleArn!,
      ...(this.queueArn ? { Queue: this.queueArn } : {}),
      Settings: {
        Inputs: [
          {
            FileInput: inputUri,
            AudioSelectors: { 'Audio Selector 1': { DefaultSelection: 'DEFAULT' } },
            VideoSelector: {},
            TimecodeSource: 'ZEROBASED',
          },
        ],
        OutputGroups: [
          {
            Name: 'Apple HLS',
            OutputGroupSettings: {
              Type: 'HLS_GROUP_SETTINGS',
              HlsGroupSettings: {
                Destination: outputUri,
                SegmentLength: 6,
                MinSegmentLength: 0,
                ManifestDurationFormat: 'INTEGER',
              },
            },
            // Escalera ABR completa (144p → 1080p). hls.js escoge la rendition
            // según el ancho de banda; el selector de calidad del front las
            // expone automáticamente al leer hls.levels.
            Outputs: [
              this.hlsOutput(1920, 1080, 5000000, '_1080'),
              this.hlsOutput(1280, 720, 3000000, '_720'),
              this.hlsOutput(854, 480, 1500000, '_480'),
              this.hlsOutput(640, 360, 800000, '_360'),
              this.hlsOutput(426, 240, 400000, '_240'),
              this.hlsOutput(256, 144, 200000, '_144'),
            ],
          },
        ],
      },
    });

    const res = await this.client!.send(command);
    const jobId = res.Job?.Id;
    if (!jobId) {
      throw new Error('MediaConvert did not return a job id');
    }

    this.logger.log(`MediaConvert HLS job ${jobId} started for ${inputS3Key}`);
    return {
      jobId,
      playbackPrefix: hlsPrefix,
      playbackKey: `${hlsPrefix}/index.m3u8`,
    };
  }

  /** Consulta el estado de un job y lo traduce a MediaTranscodeStatus. */
  async getJobStatus(jobId: string): Promise<MediaTranscodeStatus> {
    this.assertConfigured();
    const res = await this.client!.send(new GetJobCommand({ Id: jobId }));
    return this.mapStatus(res.Job?.Status);
  }

  private mapStatus(status?: string): MediaTranscodeStatus {
    switch (status) {
      case 'COMPLETE':
        return MediaTranscodeStatus.READY;
      case 'ERROR':
      case 'CANCELED':
        return MediaTranscodeStatus.FAILED;
      case 'SUBMITTED':
      case 'PROGRESSING':
        return MediaTranscodeStatus.TRANSCODING;
      default:
        return MediaTranscodeStatus.TRANSCODING;
    }
  }

  /**
   * Construye el overlay de marca de agua (logo FAS) escalado a la resolución
   * de cada rendition, para que se vea proporcionado en 1080p/720p/480p. El
   * logo FAS es apaisado (~2.26:1); se fija su ancho al ~15% del ancho del
   * video y se deriva el alto. Se posiciona con un margen del 3%. Devuelve
   * undefined si no hay watermark configurado (transcode normal, sin logo).
   */
  private buildWatermark(videoW: number, videoH: number) {
    if (!this.watermarkKey) return undefined;

    const LOGO_RATIO = 1013 / 448; // ancho/alto del PNG original
    const wmW = Math.round(videoW * 0.15);
    const wmH = Math.round(wmW / LOGO_RATIO);
    const marginX = Math.round(videoW * 0.03);
    const marginY = Math.round(videoH * 0.03);

    const right = videoW - wmW - marginX;
    const bottom = videoH - wmH - marginY;
    const pos: Record<string, { x: number; y: number }> = {
      'top-left': { x: marginX, y: marginY },
      'top-right': { x: right, y: marginY },
      'bottom-left': { x: marginX, y: bottom },
      'bottom-right': { x: right, y: bottom },
    };
    const { x, y } = pos[this.watermarkPosition] ?? pos['bottom-right'];

    return {
      ImageInserter: {
        InsertableImages: [
          {
            ImageInserterInput: `s3://${this.bucket}/${this.watermarkKey}`,
            Layer: 1,
            Opacity: this.watermarkOpacity,
            ImageX: Math.max(0, x),
            ImageY: Math.max(0, y),
            Width: wmW,
            Height: wmH,
            FadeIn: 0,
            FadeOut: 0,
          },
        ],
      },
    };
  }

  /** Construye una rendition HLS (H.264 + AAC) a la resolución/bitrate dados. */
  private hlsOutput(width: number, height: number, bitrate: number, suffix: string) {
    const watermark = this.buildWatermark(width, height);
    return {
      NameModifier: suffix,
      ContainerSettings: { Container: 'M3U8' as const },
      VideoDescription: {
        Width: width,
        Height: height,
        ...(watermark ? { VideoPreprocessors: watermark } : {}),
        CodecSettings: {
          Codec: 'H_264' as const,
          H264Settings: {
            RateControlMode: 'QVBR' as const,
            MaxBitrate: bitrate,
            QvbrSettings: { QvbrQualityLevel: 7 },
            GopSizeUnits: 'SECONDS' as const,
            GopSize: 2,
          },
        },
      },
      AudioDescriptions: [
        {
          CodecSettings: {
            Codec: 'AAC' as const,
            AacSettings: {
              Bitrate: 96000,
              CodingMode: 'CODING_MODE_2_0' as const,
              SampleRate: 48000,
            },
          },
        },
      ],
    };
  }
}
