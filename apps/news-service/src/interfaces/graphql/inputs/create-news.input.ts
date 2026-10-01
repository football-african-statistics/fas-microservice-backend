import { InputType, Field } from '@nestjs/graphql';
import { IsString, IsOptional, IsUUID, IsIn, IsUrl, Length, ValidateIf } from 'class-validator';

export const NEWS_CATEGORIES = [
  'TRANSFER_ZONE',
  'CUP',
  'STATISTICS',
  'NATIONAL_TEAM',
  'RESULTS',
  'CAF',
  'GENERAL',
] as const;

export const NEWS_STATUSES = ['DRAFT', 'PUBLISHED', 'ARCHIVED'] as const;

export const RELATED_ENTITY_TYPES = ['PLAYER', 'TEAM', 'MATCH', 'COMPETITION'] as const;

@InputType()
export class CreateNewsInput {
  @Field()
  @IsString()
  @Length(1, 200)
  title!: string;

  @Field({ description: 'Full article body (HTML/markdown)' })
  @IsString()
  @Length(1, 100000)
  body!: string;

  @Field({ nullable: true, description: 'Short teaser shown in listings' })
  @IsOptional()
  @IsString()
  @Length(1, 500)
  summary?: string;

  @Field({ nullable: true })
  @IsOptional()
  @IsUrl()
  coverImageUrl?: string;

  @Field({
    nullable: true,
    defaultValue: 'GENERAL',
    description: 'TRANSFER_ZONE | CUP | STATISTICS | NATIONAL_TEAM | RESULTS | CAF | GENERAL',
  })
  @IsOptional()
  @IsIn(NEWS_CATEGORIES as unknown as string[])
  category?: string;

  @Field({
    nullable: true,
    defaultValue: 'DRAFT',
    description: 'DRAFT | PUBLISHED | ARCHIVED',
  })
  @IsOptional()
  @IsIn(NEWS_STATUSES as unknown as string[])
  status?: string;

  @Field({
    nullable: true,
    description: 'PLAYER | TEAM | MATCH | COMPETITION — kind of entity this news links to',
  })
  @IsOptional()
  @IsIn(RELATED_ENTITY_TYPES as unknown as string[])
  relatedEntityType?: string;

  @Field({ nullable: true, description: 'UUID of the related entity (required if type is set)' })
  @ValidateIf((o) => o.relatedEntityType != null)
  @IsUUID()
  relatedEntityId?: string;
}
