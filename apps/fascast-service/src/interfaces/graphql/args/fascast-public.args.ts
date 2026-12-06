import { ArgsType, Field } from '@nestjs/graphql';
import { IsEnum, IsOptional, IsString } from 'class-validator';
import { PaginationArgs } from '@fas/shared';
import { FascastEpisodeCategory, FascastEpisodeFormat, FascastLanguage } from '@domain/enums';

/**
 * Filtros de la API pública. No expone `status`: las consultas públicas sólo
 * devuelven episodios y pódcasts publicados (el estado no es filtrable).
 */
@ArgsType()
export class FascastPublicEpisodesArgs extends PaginationArgs {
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
