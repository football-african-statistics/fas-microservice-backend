import { InputType, Field, ID } from '@nestjs/graphql';
import { ReviewDecision } from '@domain/enums';

@InputType()
export class ReviewDocumentInput {
  @Field(() => ID)
  documentId!: string;

  @Field(() => ReviewDecision)
  decision!: ReviewDecision;

  @Field({ nullable: true, description: 'Optional review notes' })
  notes?: string;
}
