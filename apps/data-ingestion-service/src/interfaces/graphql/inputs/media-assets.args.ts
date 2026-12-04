import { ArgsType, Field } from '@nestjs/graphql';
import { IsOptional, IsString } from 'class-validator';
import { PaginationArgs, MediaOwnerType, MediaAssetStatus } from '@fas/shared';

/**
 * Argumentos para listar assets. Hereda page/limit de PaginationArgs.
 * Los filtros por owner permiten obtener "los assets de este jugador/equipo/...".
 */
@ArgsType()
export class MediaAssetsArgs extends PaginationArgs {
  @Field(() => MediaOwnerType, { nullable: true })
  @IsOptional()
  ownerType?: MediaOwnerType;

  @Field({ nullable: true })
  @IsOptional()
  @IsString()
  ownerId?: string;

  @Field(() => MediaAssetStatus, { nullable: true })
  @IsOptional()
  status?: MediaAssetStatus;
}
