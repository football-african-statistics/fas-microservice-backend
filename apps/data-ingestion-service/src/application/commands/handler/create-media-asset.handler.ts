import { CommandHandler, ICommandHandler } from '@nestjs/cqrs';
import { BadRequestException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Not, Repository } from 'typeorm';
import { MediaService, MediaAssetStatus, MediaAssetKind, kindFromContentType } from '@fas/shared';
import { CreateMediaAssetCommand } from '../create-media-asset.command';
import { MediaAssetOrmEntity } from '@infrastructure/persistence/postgres/entities/media-asset.orm-entity';

/** Máximo de videos publicables por entidad (OBS-11). Configurable si hiciera falta. */
const MAX_VIDEOS_PER_OWNER = 3;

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

    // Regla de negocio (OBS-11): máximo 3 videos por entidad. Se cuentan los
    // videos no rechazados de la entidad; REJECTED libera cupo.
    if (kind === MediaAssetKind.VIDEO) {
      const videos = await this.repo.count({
        where: {
          ownerType: input.ownerType,
          ownerId: input.ownerId,
          kind: MediaAssetKind.VIDEO,
          status: Not(MediaAssetStatus.REJECTED),
        },
      });
      if (videos >= MAX_VIDEOS_PER_OWNER) {
        throw new BadRequestException(
          `Esta entidad ya tiene el máximo de ${MAX_VIDEOS_PER_OWNER} videos permitidos.`,
        );
      }
    }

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
