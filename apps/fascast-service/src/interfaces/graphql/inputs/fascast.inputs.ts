import { Field, InputType, ID, Int } from '@nestjs/graphql';
import {
  IsDateString,
  IsEnum,
  IsInt,
  IsOptional,
  IsString,
  IsUUID,
  Length,
  Min,
  ValidateIf,
} from 'class-validator';
import {
  FascastEpisodeCategory,
  FascastEpisodeFormat,
  FascastLanguage,
  FascastRelatedEntityType,
  FascastStatus,
} from '@domain/enums';
import { FascastAssetKind } from '@domain/enums';

@InputType()
export class CreatePodcastInput {
  @Field()
  @IsString()
  @Length(1, 200)
  title!: string;

  @Field({ nullable: true })
  @IsOptional()
  @IsString()
  @Length(1, 2000)
  description?: string;

  @Field(() => FascastLanguage, { nullable: true, defaultValue: FascastLanguage.ES })
  @IsOptional()
  @IsEnum(FascastLanguage)
  language?: FascastLanguage;

  @Field({ nullable: true })
  @IsOptional()
  @IsString()
  coverKey?: string;

  @Field(() => FascastStatus, { nullable: true, defaultValue: FascastStatus.DRAFT })
  @IsOptional()
  @IsEnum(FascastStatus)
  status?: FascastStatus;
}

@InputType()
export class UpdatePodcastInput {
  @Field(() => ID)
  @IsUUID()
  id!: string;

  @Field({ nullable: true })
  @IsOptional()
  @IsString()
  @Length(1, 200)
  title?: string;

  @Field({ nullable: true })
  @IsOptional()
  @IsString()
  @Length(1, 2000)
  description?: string;

  @Field(() => FascastLanguage, { nullable: true })
  @IsOptional()
  @IsEnum(FascastLanguage)
  language?: FascastLanguage;

  @Field(() => FascastStatus, { nullable: true })
  @IsOptional()
  @IsEnum(FascastStatus)
  status?: FascastStatus;

  @Field({ nullable: true })
  @IsOptional()
  @IsString()
  coverKey?: string;
}

@InputType()
export class CreateEpisodeInput {
  @Field(() => ID)
  @IsUUID()
  podcastId!: string;

  @Field()
  @IsString()
  @Length(1, 200)
  title!: string;

  @Field({ nullable: true })
  @IsOptional()
  @IsString()
  @Length(1, 4000)
  description?: string;

  @Field(() => FascastEpisodeFormat, {
    nullable: true,
    defaultValue: FascastEpisodeFormat.NEWS_ROUNDUP,
  })
  @IsOptional()
  @IsEnum(FascastEpisodeFormat)
  format?: FascastEpisodeFormat;

  @Field(() => FascastEpisodeCategory, {
    nullable: true,
    defaultValue: FascastEpisodeCategory.GENERAL,
  })
  @IsOptional()
  @IsEnum(FascastEpisodeCategory)
  category?: FascastEpisodeCategory;

  @Field(() => FascastLanguage, { nullable: true, defaultValue: FascastLanguage.ES })
  @IsOptional()
  @IsEnum(FascastLanguage)
  language?: FascastLanguage;

  @Field({ nullable: true, description: 'Fecha de grabación (YYYY-MM-DD); define la temporada' })
  @IsOptional()
  @IsDateString()
  recordedOn?: string;

  @Field(() => Int, { nullable: true, description: 'Duración en segundos' })
  @IsOptional()
  @IsInt()
  @Min(0)
  durationSeconds?: number;

  @Field(() => FascastRelatedEntityType, { nullable: true })
  @IsOptional()
  @IsEnum(FascastRelatedEntityType)
  relatedEntityType?: FascastRelatedEntityType;

  @Field({ nullable: true })
  @IsOptional()
  @ValidateIf((o) => o.relatedEntityType != null)
  @IsUUID()
  relatedEntityId?: string;

  @Field(() => FascastStatus, { nullable: true, defaultValue: FascastStatus.DRAFT })
  @IsOptional()
  @IsEnum(FascastStatus)
  status?: FascastStatus;

  @Field({ nullable: true, description: 'Key S3 del audio subido' })
  @IsOptional()
  @IsString()
  audioKey?: string;

  @Field({ nullable: true })
  @IsOptional()
  @IsString()
  audioContentType?: string;

  @Field({ nullable: true, description: 'Key S3 del vídeo subido' })
  @IsOptional()
  @IsString()
  videoKey?: string;

  @Field({ nullable: true })
  @IsOptional()
  @IsString()
  videoContentType?: string;

  @Field({ nullable: true, description: 'Key S3 de la portada' })
  @IsOptional()
  @IsString()
  coverKey?: string;
}

@InputType()
export class UpdateEpisodeInput {
  @Field(() => ID)
  @IsUUID()
  id!: string;

  @Field({ nullable: true })
  @IsOptional()
  @IsString()
  @Length(1, 200)
  title?: string;

  @Field({ nullable: true })
  @IsOptional()
  @IsString()
  @Length(1, 4000)
  description?: string;

  @Field(() => FascastEpisodeFormat, { nullable: true })
  @IsOptional()
  @IsEnum(FascastEpisodeFormat)
  format?: FascastEpisodeFormat;

  @Field(() => FascastEpisodeCategory, { nullable: true })
  @IsOptional()
  @IsEnum(FascastEpisodeCategory)
  category?: FascastEpisodeCategory;

  @Field(() => FascastLanguage, { nullable: true })
  @IsOptional()
  @IsEnum(FascastLanguage)
  language?: FascastLanguage;

  @Field({ nullable: true })
  @IsOptional()
  @IsDateString()
  recordedOn?: string;

  @Field(() => Int, { nullable: true })
  @IsOptional()
  @IsInt()
  @Min(0)
  durationSeconds?: number;

  @Field(() => FascastRelatedEntityType, { nullable: true })
  @IsOptional()
  @IsEnum(FascastRelatedEntityType)
  relatedEntityType?: FascastRelatedEntityType;

  @Field({ nullable: true })
  @IsOptional()
  @ValidateIf((o) => o.relatedEntityType != null)
  @IsUUID()
  relatedEntityId?: string;

  @Field(() => FascastStatus, { nullable: true })
  @IsOptional()
  @IsEnum(FascastStatus)
  status?: FascastStatus;

  @Field({ nullable: true })
  @IsOptional()
  @IsString()
  audioKey?: string;

  @Field({ nullable: true })
  @IsOptional()
  @IsString()
  audioContentType?: string;

  @Field({ nullable: true })
  @IsOptional()
  @IsString()
  videoKey?: string;

  @Field({ nullable: true })
  @IsOptional()
  @IsString()
  videoContentType?: string;

  @Field({ nullable: true })
  @IsOptional()
  @IsString()
  coverKey?: string;
}

@InputType()
export class RequestFascastUploadInput {
  @Field(() => FascastAssetKind)
  @IsEnum(FascastAssetKind)
  kind!: FascastAssetKind;

  @Field({ description: 'ID del episodio (si es AUDIO/VIDEO) o del pódcast (COVER)' })
  @IsUUID()
  ownerId!: string;

  @Field()
  @IsString()
  filename!: string;

  @Field({ description: 'audio/mpeg, audio/mp4, video/mp4, image/jpeg…' })
  @IsString()
  contentType!: string;
}
