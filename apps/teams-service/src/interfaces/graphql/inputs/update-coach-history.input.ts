import { InputType, Field, Int } from '@nestjs/graphql';
import { IsNotEmpty, IsOptional, IsString, IsUUID, IsInt, Length } from 'class-validator';

@InputType()
export class UpdateCoachHistoryInput {
  @Field()
  @IsNotEmpty()
  @IsUUID()
  id!: string;

  @Field({ nullable: true })
  @IsOptional()
  @IsString()
  @Length(1, 100)
  teamName?: string;

  @Field({ nullable: true })
  @IsOptional()
  @IsString()
  @Length(3, 3)
  countryCode?: string;

  @Field({ nullable: true })
  @IsOptional()
  @IsString()
  role?: string;

  @Field(() => Int, { nullable: true })
  @IsOptional()
  @IsInt()
  startYear?: number;

  @Field(() => Int, { nullable: true })
  @IsOptional()
  @IsInt()
  endYear?: number;

  @Field({ nullable: true })
  @IsOptional()
  @IsString()
  achievementBadge?: string;
}
