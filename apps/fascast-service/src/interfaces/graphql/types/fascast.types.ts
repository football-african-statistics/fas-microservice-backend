import { Field, ID, Int, ObjectType, Directive } from '@nestjs/graphql';
import {
  FascastEpisodeCategory,
  FascastEpisodeFormat,
  FascastLanguage,
  FascastRelatedEntityType,
  FascastStatus,
} from '@domain/enums';

@ObjectType({ description: 'Programa de FASCAST (show) que agrupa episodios' })
@Directive('@key(fields: "id")')
export class FascastPodcastType {
  @Field(() => ID)
  id!: string;

  @Field()
  title!: string;

  @Field()
  slug!: string;

  @Field({ nullable: true })
  description?: string;

  @Field(() => FascastLanguage)
  language!: FascastLanguage;

  @Field(() => FascastStatus)
  status!: FascastStatus;

  @Field({ nullable: true, description: 'URL firmada de la portada (temporal)' })
  coverUrl?: string;

  @Field({ nullable: true })
  publishedAt?: Date;

  @Field()
  createdAt!: Date;

  @Field()
  updatedAt!: Date;
}

@ObjectType({ description: 'Episodio de FASCAST (audio y/o vídeo)' })
@Directive('@key(fields: "id")')
export class FascastEpisodeType {
  @Field(() => ID)
  id!: string;

  @Field(() => ID)
  podcastId!: string;

  @Field(() => Int, { description: 'Número de episodio dentro del pódcast' })
  number!: number;

  @Field()
  title!: string;

  @Field({ nullable: true })
  description?: string;

  @Field(() => FascastEpisodeFormat)
  format!: FascastEpisodeFormat;

  @Field(() => FascastEpisodeCategory)
  category!: FascastEpisodeCategory;

  @Field(() => FascastLanguage)
  language!: FascastLanguage;

  @Field({ nullable: true, description: 'Fecha de grabación (YYYY-MM-DD)' })
  recordedOn?: string;

  @Field({ description: 'Temporada de fútbol agosto-julio, p. ej. 2025-26' })
  season!: string;

  @Field(() => Int, { nullable: true })
  durationSeconds?: number;

  @Field(() => FascastStatus)
  status!: FascastStatus;

  @Field(() => FascastRelatedEntityType, { nullable: true })
  relatedEntityType?: FascastRelatedEntityType;

  @Field(() => ID, { nullable: true })
  relatedEntityId?: string;

  @Field({ nullable: true, description: 'URL firmada del audio (temporal)' })
  audioUrl?: string;

  @Field({ nullable: true, description: 'URL firmada del vídeo (temporal)' })
  videoUrl?: string;

  @Field({ nullable: true, description: 'URL firmada de la portada (temporal)' })
  coverUrl?: string;

  @Field({ nullable: true })
  publishedAt?: Date;

  @Field()
  createdAt!: Date;

  @Field()
  updatedAt!: Date;
}

@ObjectType({ description: 'Ticket para subir un archivo directamente a S3' })
export class FascastUploadTicketType {
  @Field({ description: 'URL presigned para el PUT (caduca en expiresIn segundos)' })
  uploadUrl!: string;

  @Field({ description: 'Key S3 que hay que enviar luego en create/update' })
  key!: string;

  @Field(() => Int)
  expiresIn!: number;
}
