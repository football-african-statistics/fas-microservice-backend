import { InputType, Field, ID } from '@nestjs/graphql';
import { IsUUID, IsString, IsOptional, Length } from 'class-validator';
import { Type } from 'class-transformer';

@InputType()
export class CreateSquadCallUpInput {
  @Field(() => ID, { description: 'National team ID (must be a national team)' })
  @IsUUID()
  teamId!: string;

  @Field()
  @IsString()
  @Length(1, 150)
  title!: string;

  @Field({ nullable: true })
  @IsOptional()
  @IsString()
  @Length(1, 150)
  competition?: string;

  @Field({ nullable: true, description: 'Window start (ISO date)' })
  @IsOptional()
  @Type(() => Date)
  windowStart?: Date;

  @Field({ nullable: true, description: 'Window end (ISO date)' })
  @IsOptional()
  @Type(() => Date)
  windowEnd?: Date;
}
