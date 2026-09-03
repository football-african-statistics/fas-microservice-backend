import { InputType, Field, ID } from '@nestjs/graphql';
import GraphQLJSON from 'graphql-type-json';
import { ReviewDecision } from '@domain/enums';
import { IsEnum, IsNotEmpty, IsUUID, IsOptional, IsString, IsObject } from 'class-validator';

@InputType()
export class ReviewDocumentInput {
  @Field(() => ID)
  @IsUUID()
  @IsNotEmpty()
  documentId!: string;

  @Field(() => ReviewDecision)
  @IsEnum(ReviewDecision)
  @IsNotEmpty()
  decision!: ReviewDecision;

  @Field({ nullable: true, description: 'Optional review notes' })
  @IsOptional()
  @IsString()
  notes?: string;

  @Field(() => GraphQLJSON, {
    nullable: true,
    description: 'Corrected extracted data submitted by the admin during review.',
  })
  @IsOptional()
  @IsObject()
  correctedData?: Record<string, any>;

  @Field(() => GraphQLJSON, {
    nullable: true,
    description:
      'Map of extracted field names to existing entity IDs (e.g. currentClub → team_id, referee → referee_id). Used to resolve references when creating entities on approval.',
  })
  @IsOptional()
  @IsObject()
  resolvedReferences?: Record<string, string>;
}
