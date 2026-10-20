import { CommandHandler, ICommandHandler } from '@nestjs/cqrs';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Logger } from '@nestjs/common';
import {
  MediaService,
  MediaAssetStatus,
  MediaAssetKind,
  MediaTranscodeStatus,
  kindFromContentType,
} from '@fas/shared';
import { CreateMediaAssetCommand } from '../create-media-asset.command';
import { TranscodeService } from '@application/services/transcode.service';
import { MediaAssetOrmEntity } from '@infrastructure/persistence/postgres/entities/media-asset.orm-entity';

@CommandHandler(CreateMediaAssetCommand)
export class CreateMediaAssetHandler implements ICommandHandler<CreateMediaAssetCommand> {
  private readonly logger = new Logger(CreateMediaAssetHandler.name);

  constructor(
    @InjectRepository(MediaAssetOrmEntity)
    private readonly repo: Repository<MediaAssetOrmEntity>,
    private readonly mediaService: MediaService,
    private readonly transcodeService: TranscodeService,
  ) {}

  async execute(command: CreateMediaAssetCommand) {
    const { input, uploadedBy } = command;
    const kind = kindFromContentType(input.contentType);

    const asset = this.repo.create({
      ownerType: input.ownerType,
      ownerId: input.ownerId,
      s3Key: input.s3Key,
      originalFilename: input.originalFilename,
      contentType: input.contentType,
      kind,
      status: MediaAssetStatus.PENDING,
      sizeBytes: input.sizeBytes,
      caption: input.caption,
      uploadedBy,
    });
    let saved = await this.repo.save(asset);

    // Transcode OBLIGATORIO para video: se dispara automáticamente al crear el
    // asset (no por acción manual). Tolerante a infra ausente/errores: si
    // MediaConvert no está configurado o el job falla al encolar, el asset
    // queda creado con transcodeStatus NONE para poder reintentar; no rompe la
    // subida. Un video sólo será reproducible cuando llegue a READY.
    if (kind === MediaAssetKind.VIDEO && this.transcodeService.isConfigured()) {
      try {
        const destPrefix = `media/${saved.ownerType.toLowerCase()}/${saved.ownerId}/${saved.id}`;
        const { jobId, playbackKey, playbackPrefix } = await this.transcodeService.startHlsJob(
          saved.s3Key,
          destPrefix,
        );
        saved.transcodeStatus = MediaTranscodeStatus.TRANSCODING;
        saved.transcodeJobId = jobId;
        saved.playbackKey = playbackKey;
        saved.playbackPrefix = playbackPrefix;
        saved = await this.repo.save(saved);
        this.logger.log(`Auto-transcode started for video asset ${saved.id} (job ${jobId})`);
      } catch (err: any) {
        this.logger.warn(`Auto-transcode failed to start for asset ${saved.id}: ${err.message}`);
      }
    }

    // Adjunta una URL firmada de lectura para que el cliente pueda mostrar el
    // asset inmediatamente tras crearlo (no se persiste).
    const url = await this.mediaService.getReadUrl(saved.s3Key).catch(() => null);
    return {
      ...saved,
      url,
      sizeBytes: saved.sizeBytes != null ? Number(saved.sizeBytes) : null,
    };
  }
}
