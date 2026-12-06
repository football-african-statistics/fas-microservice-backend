import { ArgsType, Field, ID } from '@nestjs/graphql';
import { IsEnum, IsOptional, IsString, IsUUID } from 'class-validator';
import { PaginationArgs } from '@fas/shared';
import {
  FascastEpisodeCategory,
  FascastEpisodeFormat,
  FascastLanguage,
  FascastStatus,
} from '@domain/enums';

@ArgsType()
export class FascastEpisodesArgs extends PaginationArgs {
  @Field(() => FascastStatus, { nullable: true })
  @IsOptional()
  @IsEnum(FascastStatus)
  status?: FascastStatus;

  @Field(() => ID, { nullable: true })
  @IsOptional()
  @IsUUID()
  podcastId?: string;

  @Field({ nullable: true, description: 'Temporada, p. ej. 2025-26' })
  @IsOptional()
  @IsString()
  season?: string;

  @Field(() => FascastEpisodeCategory, { nullable: true })
  @IsOptional()
  @IsEnum(FascastEpisodeCategory)
  category?: FascastEpisodeCategory;

  @Field(() => FascastEpisodeFormat, { nullable: true })
  @IsOptional()
  @IsEnum(FascastEpisodeFormat)
  format?: FascastEpisodeFormat;

  @Field(() => FascastLanguage, { nullable: true })
  @IsOptional()
  @IsEnum(FascastLanguage)
  language?: FascastLanguage;

  @Field({ nullable: true, description: 'Búsqueda por título/descripción' })
  @IsOptional()
  @IsString()
  search?: string;
}
