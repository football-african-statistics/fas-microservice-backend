import { Resolver, Query, Mutation, Args, ID, ObjectType } from '@nestjs/graphql';
import { CommandBus } from '@nestjs/cqrs';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, FindOptionsWhere } from 'typeorm';
import { UseGuards, ForbiddenException, BadRequestException } from '@nestjs/common';
import {
  JwtAuthGuard,
  RolesGuard,
  Roles,
  CurrentUser,
  Paginated,
  buildPaginationMeta,
  MediaTranscodeStatus,
  MediaAssetStatus,
} from '@fas/shared';
import { MediaService } from '@fas/shared';

import { MediaAssetType } from '@interfaces/graphql/types/media-asset.type';
import { MediaUploadTicket } from '@interfaces/graphql/types/media-upload-ticket.type';
import { PlaybackTicket } from '@interfaces/graphql/types/playback-ticket.type';
import { HlsPackage } from '@interfaces/graphql/types/hls-package.type';
import { RequestMediaUploadInput } from '@interfaces/graphql/inputs/request-media-upload.input';
import { CreateMediaAssetInput } from '@interfaces/graphql/inputs/create-media-asset.input';
import { MediaAssetsArgs } from '@interfaces/graphql/inputs/media-assets.args';
import { RequestMediaUploadCommand } from '@application/commands/request-media-upload.command';
import { CreateMediaAssetCommand } from '@application/commands/create-media-asset.command';
import { DeleteMediaAssetCommand } from '@application/commands/delete-media-asset.command';
import { StartTranscodeCommand } from '@application/commands/start-transcode.command';
import { SyncTranscodeStatusCommand } from '@application/commands/sync-transcode-status.command';
import { ModerateMediaAssetCommand } from '@application/commands/moderate-media-asset.command';
import { MediaAssetOrmEntity } from '@infrastructure/persistence/postgres/entities/media-asset.orm-entity';

/**
 * Roles autorizados a reproducir video protegido (partidos completos). Se
 * excluyen FAN/PUBLIC. Ajustable por el env PLAYBACK_ALLOWED_ROLES
 * (lista separada por comas) para no requerir redeploy al cambiar la política.
 */
const DEFAULT_PLAYBACK_ROLES = [
  'SUPER_ADMIN',
  'CLUB_ADMIN',
  'MEDIA',
  'PREMIUM',
  'BETTING',
  'AGENT',
  'SCOUT',
  'ACADEMY',
];
const PLAYBACK_TICKET_TTL = 7200; // 2h — cubre un partido completo

@ObjectType()
class MediaAssetsResponse extends Paginated(MediaAssetType) {}

@Resolver(() => MediaAssetType)
export class MediaAssetResolver {
  constructor(
    private readonly commandBus: CommandBus,
    private readonly mediaService: MediaService,
    @InjectRepository(MediaAssetOrmEntity)
    private readonly repo: Repository<MediaAssetOrmEntity>,
  ) {}

  /**
   * Adjunta una URL firmada de lectura a un asset (bucket privado). Convierte
   * también sizeBytes (bigint → string en runtime) a number para GraphQL Int.
   */
  private async withSignedUrl(asset: MediaAssetOrmEntity) {
    const url = await this.mediaService.getReadUrl(asset.s3Key).catch(() => null);
    return {
      ...asset,
      url,
      sizeBytes: asset.sizeBytes != null ? Number(asset.sizeBytes) : null,
    };
  }

  // ─────────────── Queries ───────────────

  @Query(() => MediaAssetsResponse, {
    name: 'mediaAssets',
    description: 'Lista paginada de assets, filtrable por entidad dueña y estado.',
  })
  async mediaAssets(@Args() args: MediaAssetsArgs) {
    const { page, limit, ownerType, ownerId, status } = args;

    const where: FindOptionsWhere<MediaAssetOrmEntity> = {};
    if (ownerType) where.ownerType = ownerType;
    if (ownerId) where.ownerId = ownerId;
    if (status) where.status = status;

    const [rows, total] = await this.repo.findAndCount({
      where,
      skip: (page - 1) * limit,
      take: limit,
      order: { createdAt: 'DESC' },
    });

    const items = await Promise.all(rows.map((r) => this.withSignedUrl(r)));
    return { items, meta: buildPaginationMeta(total, page, limit) };
  }

  @Query(() => MediaAssetType, {
    name: 'mediaAsset',
    nullable: true,
    description: 'Obtiene un asset por ID (con URL firmada de lectura).',
  })
  async mediaAsset(@Args('id', { type: () => ID }) id: string) {
    const asset = await this.repo.findOne({ where: { id } });
    return asset ? this.withSignedUrl(asset) : null;
  }

  // ─────────────── Mutations ───────────────

  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('SUPER_ADMIN', 'CLUB_ADMIN')
  @Mutation(() => MediaUploadTicket, {
    name: 'mediaAssetRequestUpload',
    description:
      'Paso 1: solicita una URL presigned para subir un archivo directo a S3. ' +
      'Tras el PUT, llama a mediaAssetCreate con la key devuelta.',
  })
  async mediaAssetRequestUpload(@Args('input') input: RequestMediaUploadInput) {
    return this.commandBus.execute(new RequestMediaUploadCommand(input));
  }

  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('SUPER_ADMIN', 'CLUB_ADMIN')
  @Mutation(() => MediaAssetType, {
    name: 'mediaAssetCreate',
    description: 'Paso 2: persiste el asset subido y lo asocia a su entidad dueña.',
  })
  async mediaAssetCreate(
    @Args('input') input: CreateMediaAssetInput,
    @CurrentUser() user: { email?: string; id?: string },
  ) {
    return this.commandBus.execute(new CreateMediaAssetCommand(input, user?.email ?? user?.id));
  }

  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('SUPER_ADMIN', 'CLUB_ADMIN')
  @Mutation(() => Boolean, {
    name: 'mediaAssetDelete',
    description: 'Elimina un asset (borra el objeto en S3 y el registro en BD).',
  })
  async mediaAssetDelete(@Args('id', { type: () => ID }) id: string): Promise<boolean> {
    return this.commandBus.execute(new DeleteMediaAssetCommand(id));
  }

  // ─────────────── Moderación (FP-64) ───────────────

  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('SUPER_ADMIN', 'CLUB_ADMIN')
  @Mutation(() => MediaAssetType, {
    name: 'mediaAssetApprove',
    description: 'Aprueba un asset (lo hace visible en la plataforma pública).',
  })
  async mediaAssetApprove(
    @Args('id', { type: () => ID }) id: string,
    @CurrentUser() user: { email?: string; id?: string },
  ) {
    return this.commandBus.execute(
      new ModerateMediaAssetCommand(id, MediaAssetStatus.APPROVED, user?.email ?? user?.id),
    );
  }

  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('SUPER_ADMIN', 'CLUB_ADMIN')
  @Mutation(() => MediaAssetType, {
    name: 'mediaAssetReject',
    description: 'Rechaza un asset (no se publica). Opcionalmente con un motivo.',
  })
  async mediaAssetReject(
    @Args('id', { type: () => ID }) id: string,
    @CurrentUser() user: { email?: string; id?: string },
    @Args('reason', { type: () => String, nullable: true }) reason?: string,
  ) {
    return this.commandBus.execute(
      new ModerateMediaAssetCommand(id, MediaAssetStatus.REJECTED, user?.email ?? user?.id, reason),
    );
  }

  // ─────────────── Video / HLS ───────────────

  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('SUPER_ADMIN', 'CLUB_ADMIN')
  @Mutation(() => MediaAssetType, {
    name: 'mediaAssetStartTranscode',
    description:
      'Inicia la transcodificación a HLS de un asset de video (AWS MediaConvert). ' + 'Solo admin.',
  })
  async mediaAssetStartTranscode(@Args('id', { type: () => ID }) id: string) {
    const asset = await this.commandBus.execute(new StartTranscodeCommand(id));
    return this.withSignedUrl(asset);
  }

  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('SUPER_ADMIN', 'CLUB_ADMIN')
  @Mutation(() => MediaAssetType, {
    name: 'mediaAssetSyncTranscode',
    description:
      'Consulta el estado del job de MediaConvert y actualiza el asset ' +
      '(marca READY/FAILED). Solo admin.',
  })
  async mediaAssetSyncTranscode(@Args('id', { type: () => ID }) id: string) {
    const asset = await this.commandBus.execute(new SyncTranscodeStatusCommand(id));
    return this.withSignedUrl(asset);
  }

  /**
   * Emite un ticket de reproducción para un video HLS: valida que el usuario
   * tenga un rol autorizado, que el asset sea un video READY, y devuelve las
   * cookies firmadas de CloudFront + la URL del manifest. El acceso al video
   * SOLO es posible por esta vía (no se expone el MP4 ni una URL directa).
   */
  @UseGuards(JwtAuthGuard)
  @Mutation(() => PlaybackTicket, {
    name: 'mediaAssetPlaybackTicket',
    description:
      'Devuelve cookies firmadas de CloudFront + URL del manifest HLS para ' +
      'reproducir un video protegido. Requiere rol autorizado y asset READY.',
  })
  async mediaAssetPlaybackTicket(
    @Args('id', { type: () => ID }) id: string,
    @CurrentUser() user: { role?: string; email?: string },
  ): Promise<PlaybackTicket> {
    // 1. Autorización por rol (configurable por env).
    const allowed = (
      process.env.PLAYBACK_ALLOWED_ROLES
        ? process.env.PLAYBACK_ALLOWED_ROLES.split(',').map((r) => r.trim())
        : DEFAULT_PLAYBACK_ROLES
    ).filter(Boolean);
    if (!user?.role || !allowed.includes(user.role)) {
      throw new ForbiddenException('Tu plan no permite reproducir este contenido.');
    }

    // 2. El asset debe existir, ser video y estar transcodificado (READY).
    const asset = await this.repo.findOne({ where: { id } });
    if (!asset) {
      throw new BadRequestException('Media asset not found');
    }
    if (asset.transcodeStatus !== MediaTranscodeStatus.READY || !asset.playbackPrefix) {
      throw new BadRequestException('El video aún no está listo para reproducir.');
    }

    // 3. Firma cookies para TODO el prefijo HLS (manifest + segmentos).
    if (!this.mediaService.canSignCloudFront()) {
      throw new BadRequestException(
        'La entrega protegida de video no está configurada en este entorno.',
      );
    }
    const cookies = this.mediaService.getSignedCookies(
      `${asset.playbackPrefix}/*`,
      PLAYBACK_TICKET_TTL,
    );
    const manifestUrl = this.mediaService.getCdnUrl(asset.playbackKey!);

    return { manifestUrl, cookies, expiresIn: PLAYBACK_TICKET_TTL };
  }

  /**
   * Emite un paquete HLS totalmente autofirmado (Opción sin cookies): los
   * manifests ya vienen reescritos con los segmentos .ts apuntando a URLs de
   * CloudFront firmadas. Es la vía que funciona cross-origin en cualquier
   * entorno (incluido localhost), ya que no depende de cookies cross-domain.
   * Mismas garantías de acceso que mediaAssetPlaybackTicket: rol autorizado y
   * asset de video en estado READY.
   */
  @UseGuards(JwtAuthGuard)
  @Mutation(() => HlsPackage, {
    name: 'mediaAssetHlsPackage',
    description:
      'Devuelve el manifest HLS maestro + variantes con segmentos firmados por ' +
      'CloudFront, listo para reproducir con hls.js sin cookies. Requiere rol ' +
      'autorizado y asset READY.',
  })
  async mediaAssetHlsPackage(
    @Args('id', { type: () => ID }) id: string,
    @CurrentUser() user: { role?: string; email?: string },
  ): Promise<HlsPackage> {
    // 1. Autorización por rol (misma política que el ticket de cookies).
    const allowed = (
      process.env.PLAYBACK_ALLOWED_ROLES
        ? process.env.PLAYBACK_ALLOWED_ROLES.split(',').map((r) => r.trim())
        : DEFAULT_PLAYBACK_ROLES
    ).filter(Boolean);
    if (!user?.role || !allowed.includes(user.role)) {
      throw new ForbiddenException('Tu plan no permite reproducir este contenido.');
    }

    // 2. El asset debe existir, ser video y estar transcodificado (READY).
    const asset = await this.repo.findOne({ where: { id } });
    if (!asset) {
      throw new BadRequestException('Media asset not found');
    }
    if (asset.transcodeStatus !== MediaTranscodeStatus.READY || !asset.playbackKey) {
      throw new BadRequestException('El video aún no está listo para reproducir.');
    }

    // 3. Firma todos los segmentos y reescribe los manifests.
    if (!this.mediaService.canSignCloudFront()) {
      throw new BadRequestException(
        'La entrega protegida de video no está configurada en este entorno.',
      );
    }
    const pkg = await this.mediaService.buildSignedHlsPackage(
      asset.playbackKey,
      PLAYBACK_TICKET_TTL,
    );

    return {
      master: pkg.master,
      renditions: pkg.renditions,
      expiresIn: PLAYBACK_TICKET_TTL,
    };
  }
}
