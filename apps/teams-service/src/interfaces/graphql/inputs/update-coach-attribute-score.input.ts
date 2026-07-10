import { InputType, Field, Int } from '@nestjs/graphql';
import { IsNotEmpty, IsOptional, IsUUID, IsInt, IsBoolean, Min, Max } from 'class-validator';

@InputType()
export class UpdateCoachAttributeScoreInput {
  @Field()
  @IsNotEmpty()
  @IsUUID()
  id!: string;

  @Field(() => Int, { nullable: true })
  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(100)
  scoreValue?: number;

  @Field({ nullable: true })
  @IsOptional()
  @IsBoolean()
  isCurrent?: boolean;
}
