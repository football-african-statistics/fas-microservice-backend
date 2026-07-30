import { InputType, Field, Int } from '@nestjs/graphql';
import { IsString, IsUUID, IsOptional, IsInt, IsDateString, Length } from 'class-validator';

@InputType()
export class CreateMatchInput {
  @Field()
  @IsUUID()
  fixtureId!: string;

  @Field()
  @IsUUID()
  homeTeamId!: string;

  @Field()
  @IsUUID()
  awayTeamId!: string;

  @Field({ nullable: true })
  @IsOptional()
  @IsUUID()
  stadiumId?: string;

  @Field({ nullable: true })
  @IsOptional()
  @IsUUID()
  refereeId?: string;

  @Field({ nullable: true })
  @IsOptional()
  @IsDateString()
  kickOff?: Date;

  @Field(() => Int, { nullable: true })
  @IsOptional()
  @IsInt()
  homeScore?: number;

  @Field(() => Int, { nullable: true })
  @IsOptional()
  @IsInt()
  awayScore?: number;

  @Field({ nullable: true, defaultValue: 'SCHEDULED' })
  @IsOptional()
  @IsString()
  @Length(1, 20)
  status?: string;

  @Field(() => Int, { nullable: true })
  @IsOptional()
  @IsInt()
  attendance?: number;
}
