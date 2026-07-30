import { InputType, Field, Int } from '@nestjs/graphql';
import { IsString, IsUUID, IsOptional, IsInt, Length } from 'class-validator';

@InputType()
export class CreateMatchEventInput {
  @Field()
  @IsUUID()
  matchId!: string;

  @Field()
  @IsString()
  @Length(1, 30)
  eventType!: string;

  @Field(() => Int)
  @IsInt()
  minute!: number;

  @Field(() => Int, { nullable: true })
  @IsOptional()
  @IsInt()
  addedTime?: number;

  @Field({ nullable: true })
  @IsOptional()
  @IsUUID()
  playerId?: string;

  @Field({ nullable: true })
  @IsOptional()
  @IsUUID()
  secondaryPlayerId?: string;

  @Field()
  @IsUUID()
  teamId!: string;

  @Field({ nullable: true })
  @IsOptional()
  @IsString()
  notes?: string;
}
