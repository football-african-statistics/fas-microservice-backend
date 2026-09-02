import { InputType, Field, ID } from '@nestjs/graphql';
import GraphQLJSON from 'graphql-type-json';
import { ReviewDecision } from '@domain/enums';

@InputType()
export class ReviewDocumentInput {
  @Field(() => ID)
  documentId!: string;

  @Field(() => ReviewDecision)
  decision!: ReviewDecision;

  @Field({ nullable: true, description: 'Optional review notes' })
  notes?: string;

  @Field(() => GraphQLJSON, {
    nullable: true,
    description: 'Corrected extracted data submitted by the admin during review.',
  })
  correctedData?: Record<string, any>;

  @Field(() => GraphQLJSON, {
    nullable: true,
    description:
      'Map of extracted field names to existing entity IDs (e.g. currentClub → team_id, referee → referee_id). Used to resolve references when creating entities on approval.',
  })
  resolvedReferences?: Record<string, string>;
}
