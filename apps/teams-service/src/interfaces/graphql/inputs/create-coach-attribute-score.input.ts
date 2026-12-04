import { InputType, Field, Int } from '@nestjs/graphql';
import { IsUUID, IsInt, IsOptional, IsString, Min, Max } from 'class-validator';

@InputType()
export class CreateCoachAttributeScoreInput {
  @Field()
  @IsUUID()
  coachId!: string;

  @Field()
  @IsUUID()
  attributeId!: string;

  @Field(() => Int)
  @IsInt()
  @Min(1)
  @Max(100)
  scoreValue!: number;

  @Field({ nullable: true })
  @IsOptional()
  @IsString()
  evaluationDate?: string;
}
