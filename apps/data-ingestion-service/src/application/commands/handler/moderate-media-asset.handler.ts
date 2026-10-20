import { CommandHandler, ICommandHandler } from '@nestjs/cqrs';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Logger, NotFoundException } from '@nestjs/common';
import { MediaService } from '@fas/shared';
import { ModerateMediaAssetCommand } from '../moderate-media-asset.command';
import { MediaAssetOrmEntity } from '@infrastructure/persistence/postgres/entities/media-asset.orm-entity';

@CommandHandler(ModerateMediaAssetCommand)
export class ModerateMediaAssetHandler implements ICommandHandler<ModerateMediaAssetCommand> {
  private readonly logger = new Logger(ModerateMediaAssetHandler.name);

  constructor(
    @InjectRepository(MediaAssetOrmEntity)
    private readonly repo: Repository<MediaAssetOrmEntity>,
    private readonly mediaService: MediaService,
  ) {}

  async execute(command: ModerateMediaAssetCommand) {
    const { id, decision, reviewedBy, reason } = command;
    const asset = await this.repo.findOne({ where: { id } });
    if (!asset) {
      throw new NotFoundException(`Media asset ${id} not found`);
    }

    asset.status = decision;
    asset.reviewedBy = reviewedBy;
    asset.reviewedAt = new Date();
    asset.reviewNotes = reason;
    const saved = await this.repo.save(asset);

    this.logger.log(`Media asset ${id} ${decision} by ${reviewedBy ?? 'unknown'}`);

    // Devuelve el asset con URL firmada para que el cliente refleje el cambio.
    const url = await this.mediaService.getReadUrl(saved.s3Key).catch(() => null);
    return {
      ...saved,
      url,
      sizeBytes: saved.sizeBytes != null ? Number(saved.sizeBytes) : null,
    };
  }
}
