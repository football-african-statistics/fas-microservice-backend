import { InputType, Field, Int } from '@nestjs/graphql';
import { IsString, IsUUID, IsOptional, IsInt, IsDateString, Length } from 'class-validator';

@InputType()
export class CreateFixtureInput {
  @Field()
  @IsUUID()
  stageId!: string;

  @Field(() => Int)
  @IsInt()
  matchdayNumber!: number;

  @Field({ nullable: true })
  @IsOptional()
  @IsString()
  @Length(1, 50)
  label?: string;

  @Field({ nullable: true })
  @IsOptional()
  @IsDateString()
  scheduledDate?: Date;
}
