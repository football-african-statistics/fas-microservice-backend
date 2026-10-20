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

  constructor(private readonly config: ConfigService) {
    this.endpoint = this.config.get('MEDIACONVERT_ENDPOINT');
    this.roleArn = this.config.get('MEDIACONVERT_ROLE_ARN');
    this.queueArn = this.config.get('MEDIACONVERT_QUEUE_ARN');
    this.bucket = this.config.get('S3_BUCKET', 'fas-platform-media');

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
            Outputs: [
              this.hlsOutput(1920, 1080, 5000000, '_1080'),
              this.hlsOutput(1280, 720, 3000000, '_720'),
              this.hlsOutput(854, 480, 1500000, '_480'),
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

  /** Construye una rendition HLS (H.264 + AAC) a la resolución/bitrate dados. */
  private hlsOutput(width: number, height: number, bitrate: number, suffix: string) {
    return {
      NameModifier: suffix,
      ContainerSettings: { Container: 'M3U8' as const },
      VideoDescription: {
        Width: width,
        Height: height,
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
