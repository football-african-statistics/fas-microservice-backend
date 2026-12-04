import { InputType, Field, ID, Int } from '@nestjs/graphql';
import { IsUUID, IsOptional, IsInt, IsBoolean, Min } from 'class-validator';

@InputType()
export class AddCallUpPlayerInput {
  @Field(() => ID)
  @IsUUID()
  callUpId!: string;

  @Field(() => ID)
  @IsUUID()
  playerId!: string;

  @Field(() => Int, { nullable: true })
  @IsOptional()
  @IsInt()
  @Min(0)
  shirtNumber?: number;

  @Field({ nullable: true, defaultValue: false })
  @IsOptional()
  @IsBoolean()
  isCaptain?: boolean;
}
