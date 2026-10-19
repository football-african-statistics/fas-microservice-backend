import { CommandHandler, ICommandHandler } from '@nestjs/cqrs';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Logger, NotFoundException } from '@nestjs/common';
import { MediaService } from '@fas/shared';
import { DeleteMediaAssetCommand } from '../delete-media-asset.command';
import { MediaAssetOrmEntity } from '@infrastructure/persistence/postgres/entities/media-asset.orm-entity';

@CommandHandler(DeleteMediaAssetCommand)
export class DeleteMediaAssetHandler implements ICommandHandler<DeleteMediaAssetCommand> {
  private readonly logger = new Logger(DeleteMediaAssetHandler.name);

  constructor(
    @InjectRepository(MediaAssetOrmEntity)
    private readonly repo: Repository<MediaAssetOrmEntity>,
    private readonly mediaService: MediaService,
  ) {}

  async execute(command: DeleteMediaAssetCommand): Promise<boolean> {
    const asset = await this.repo.findOne({ where: { id: command.id } });
    if (!asset) {
      throw new NotFoundException(`Media asset ${command.id} not found`);
    }

    // Borra el objeto de S3 (best-effort) e invalida CDN antes de quitar el registro.
    try {
      await this.mediaService.delete(asset.s3Key);
      await this.mediaService.invalidateCdn([`/${asset.s3Key}`]);
    } catch (err: any) {
      this.logger.warn(`Failed to delete S3 object ${asset.s3Key}: ${err.message}`);
    }

    await this.repo.remove(asset);
    this.logger.log(`Media asset ${command.id} deleted (DB + S3)`);
    return true;
  }
}
