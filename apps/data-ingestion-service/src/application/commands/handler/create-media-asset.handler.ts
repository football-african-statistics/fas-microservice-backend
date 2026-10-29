import { CommandHandler, ICommandHandler } from '@nestjs/cqrs';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { MediaService, MediaAssetStatus, kindFromContentType } from '@fas/shared';
import { CreateMediaAssetCommand } from '../create-media-asset.command';
import { MediaAssetOrmEntity } from '@infrastructure/persistence/postgres/entities/media-asset.orm-entity';

@CommandHandler(CreateMediaAssetCommand)
export class CreateMediaAssetHandler implements ICommandHandler<CreateMediaAssetCommand> {
  constructor(
    @InjectRepository(MediaAssetOrmEntity)
    private readonly repo: Repository<MediaAssetOrmEntity>,
    private readonly mediaService: MediaService,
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
    const saved = await this.repo.save(asset);

    // NOTA: el transcode de video NO se dispara aquí. El asset se crea en
    // avStatus=PENDING; una Lambda (ClamAV) escanea el objeto recién subido y
    // el AvScanPollerService lo marca CLEAN/INFECTED. El transcode se lanza
    // desde el poller SOLO cuando el escaneo antivirus resulta CLEAN, para no
    // procesar contenido sin escanear (FP-76).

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
