import { CommandHandler, ICommandHandler } from '@nestjs/cqrs';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Logger, NotFoundException, Inject } from '@nestjs/common';
import { MediaService } from '@fas/shared';
import { ModerateMediaAssetCommand } from '../moderate-media-asset.command';
import { MediaAssetOrmEntity } from '@infrastructure/persistence/postgres/entities/media-asset.orm-entity';
import { MEDIA_STATUS_NOTIFIER, MediaStatusNotifier } from '@domain/ports';

@CommandHandler(ModerateMediaAssetCommand)
export class ModerateMediaAssetHandler implements ICommandHandler<ModerateMediaAssetCommand> {
  private readonly logger = new Logger(ModerateMediaAssetHandler.name);

  constructor(
    @InjectRepository(MediaAssetOrmEntity)
    private readonly repo: Repository<MediaAssetOrmEntity>,
    private readonly mediaService: MediaService,
    @Inject(MEDIA_STATUS_NOTIFIER)
    private readonly notifier: MediaStatusNotifier,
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

    // Notifica el cambio de moderación en vivo (WebSocket).
    void this.notifier.notifyStatus({
      mediaAssetId: saved.id,
      ownerType: saved.ownerType,
      ownerId: saved.ownerId,
      status: saved.status,
      avStatus: saved.avStatus,
      transcodeStatus: saved.transcodeStatus,
      kind: saved.kind,
    });

    // Devuelve el asset con URL firmada para que el cliente refleje el cambio.
    const url = await this.mediaService.getReadUrl(saved.s3Key).catch(() => null);
    return {
      ...saved,
      url,
      sizeBytes: saved.sizeBytes != null ? Number(saved.sizeBytes) : null,
    };
  }
}
