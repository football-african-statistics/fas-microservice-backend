import { CommandHandler, ICommandHandler } from '@nestjs/cqrs';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { NotFoundException, Logger } from '@nestjs/common';
import { SyncTranscodeStatusCommand } from '../sync-transcode-status.command';
import { TranscodeService } from '@application/services/transcode.service';
import { MediaAssetOrmEntity } from '@infrastructure/persistence/postgres/entities/media-asset.orm-entity';

/**
 * Consulta el estado del job de MediaConvert y actualiza el asset. Pensado para
 * llamarse por polling (o desde un webhook/EventBridge que resuelva el id del
 * asset y dispare este comando). Marca READY/FAILED cuando corresponde.
 */
@CommandHandler(SyncTranscodeStatusCommand)
export class SyncTranscodeStatusHandler implements ICommandHandler<SyncTranscodeStatusCommand> {
  private readonly logger = new Logger(SyncTranscodeStatusHandler.name);

  constructor(
    @InjectRepository(MediaAssetOrmEntity)
    private readonly repo: Repository<MediaAssetOrmEntity>,
    private readonly transcodeService: TranscodeService,
  ) {}

  async execute(command: SyncTranscodeStatusCommand): Promise<MediaAssetOrmEntity> {
    const asset = await this.repo.findOne({ where: { id: command.mediaAssetId } });
    if (!asset) {
      throw new NotFoundException(`Media asset ${command.mediaAssetId} not found`);
    }
    if (!asset.transcodeJobId) {
      // Nada que sincronizar: no se ha disparado transcodificación.
      return asset;
    }

    const status = await this.transcodeService.getJobStatus(asset.transcodeJobId);
    if (status !== asset.transcodeStatus) {
      asset.transcodeStatus = status;
      await this.repo.save(asset);
      this.logger.log(
        `Asset ${asset.id} transcode status → ${status} (job ${asset.transcodeJobId})`,
      );
    }
    return asset;
  }
}
