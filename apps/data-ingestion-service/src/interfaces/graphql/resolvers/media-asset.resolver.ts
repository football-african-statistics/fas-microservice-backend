import { Resolver, Query, Mutation, Args, ID, ObjectType } from '@nestjs/graphql';
import { CommandBus } from '@nestjs/cqrs';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, FindOptionsWhere } from 'typeorm';
import { UseGuards } from '@nestjs/common';
import {
  JwtAuthGuard,
  RolesGuard,
  Roles,
  CurrentUser,
  Paginated,
  buildPaginationMeta,
} from '@fas/shared';
import { MediaService } from '@fas/shared';

import { MediaAssetType } from '@interfaces/graphql/types/media-asset.type';
import { MediaUploadTicket } from '@interfaces/graphql/types/media-upload-ticket.type';
import { RequestMediaUploadInput } from '@interfaces/graphql/inputs/request-media-upload.input';
import { CreateMediaAssetInput } from '@interfaces/graphql/inputs/create-media-asset.input';
import { MediaAssetsArgs } from '@interfaces/graphql/inputs/media-assets.args';
import { RequestMediaUploadCommand } from '@application/commands/request-media-upload.command';
import { CreateMediaAssetCommand } from '@application/commands/create-media-asset.command';
import { DeleteMediaAssetCommand } from '@application/commands/delete-media-asset.command';
import { MediaAssetOrmEntity } from '@infrastructure/persistence/postgres/entities/media-asset.orm-entity';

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
}
