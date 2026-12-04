import { CommandHandler, ICommandHandler } from '@nestjs/cqrs';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { BadRequestException, NotFoundException, Logger } from '@nestjs/common';
import { MediaAssetKind, MediaTranscodeStatus } from '@fas/shared';
import { StartTranscodeCommand } from '../start-transcode.command';
import { TranscodeService } from '@application/services/transcode.service';
import { MediaAssetOrmEntity } from '@infrastructure/persistence/postgres/entities/media-asset.orm-entity';

@CommandHandler(StartTranscodeCommand)
export class StartTranscodeHandler implements ICommandHandler<StartTranscodeCommand> {
  private readonly logger = new Logger(StartTranscodeHandler.name);

  constructor(
    @InjectRepository(MediaAssetOrmEntity)
    private readonly repo: Repository<MediaAssetOrmEntity>,
    private readonly transcodeService: TranscodeService,
  ) {}

  async execute(command: StartTranscodeCommand): Promise<MediaAssetOrmEntity> {
    const asset = await this.repo.findOne({ where: { id: command.mediaAssetId } });
    if (!asset) {
      throw new NotFoundException(`Media asset ${command.mediaAssetId} not found`);
    }
    if (asset.kind !== MediaAssetKind.VIDEO) {
      throw new BadRequestException('Only VIDEO assets can be transcoded to HLS');
    }
    if (!this.transcodeService.isConfigured()) {
      throw new BadRequestException(
        'Transcoding is not available: MediaConvert is not configured on this environment.',
      );
    }

    // Prefijo de salida determinista por asset, dentro de la carpeta del owner.
    const destPrefix = `media/${asset.ownerType.toLowerCase()}/${asset.ownerId}/${asset.id}`;
    const { jobId, playbackKey, playbackPrefix } = await this.transcodeService.startHlsJob(
      asset.s3Key,
      destPrefix,
    );

    asset.transcodeStatus = MediaTranscodeStatus.TRANSCODING;
    asset.transcodeJobId = jobId;
    asset.playbackKey = playbackKey;
    asset.playbackPrefix = playbackPrefix;
    const saved = await this.repo.save(asset);

    this.logger.log(`Transcode started for asset ${asset.id} (job ${jobId})`);
    return saved;
  }
}
