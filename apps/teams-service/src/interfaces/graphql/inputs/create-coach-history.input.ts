import { InputType, Field, Int } from '@nestjs/graphql';
import { IsString, IsUUID, IsOptional, IsInt, Length } from 'class-validator';

@InputType()
export class CreateCoachHistoryInput {
  @Field()
  @IsUUID()
  coachId!: string;

  @Field()
  @IsString()
  @Length(1, 100)
  teamName!: string;

  @Field()
  @IsString()
  @Length(3, 3)
  countryCode!: string;

  @Field({ nullable: true, defaultValue: 'Head Coach' })
  @IsOptional()
  @IsString()
  role?: string;

  @Field(() => Int)
  @IsInt()
  startYear!: number;

  @Field(() => Int, { nullable: true })
  @IsOptional()
  @IsInt()
  endYear?: number;

  @Field({ nullable: true })
  @IsOptional()
  @IsString()
  achievementBadge?: string;
}
