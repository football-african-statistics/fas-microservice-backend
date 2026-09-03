import { ObjectType, Field, ID, Int } from '@nestjs/graphql';

@ObjectType({
  description:
    'A player attribute value (from OCR CVs). Technical attributes carry a numeric scoreValue; fitness/psyche/quality attributes are flags (scoreValue null).',
})
export class PlayerAttributeScoreType {
  @Field(() => ID)
  id!: string;

  @Field(() => ID, { description: 'Attribute catalog FK' })
  attributeId!: string;

  @Field({ nullable: true, description: 'Attribute code (e.g. PASSING, DETERMINATION)' })
  code?: string;

  @Field({ nullable: true, description: 'Human-readable attribute name' })
  displayName?: string;

  @Field({ description: 'Category: TECHNICAL | FITNESS | PSYCHE | QUALITY' })
  category!: string;

  @Field(() => Int, {
    nullable: true,
    description: 'Numeric score (technical attributes). Null for flag-type qualities.',
  })
  scoreValue?: number;
}
