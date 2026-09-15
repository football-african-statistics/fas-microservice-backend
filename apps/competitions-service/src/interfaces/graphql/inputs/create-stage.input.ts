import { InputType, Field, Int } from '@nestjs/graphql';
import { IsString, IsUUID, IsOptional, IsBoolean, IsInt, Length, Min } from 'class-validator';

@InputType()
export class CreateStageInput {
  @Field()
  @IsUUID()
  competitionId!: string;

  @Field()
  @IsString()
  @Length(1, 100)
  name!: string;

  @Field()
  @IsString()
  @Length(1, 20)
  stageType!: string;

  @Field(() => Int, { nullable: true, defaultValue: 1 })
  @IsOptional()
  @IsInt()
  sortOrder?: number;

  @Field(() => Int, { nullable: true, defaultValue: 0, description: 'Top N positions promoted' })
  @IsOptional()
  @IsInt()
  @Min(0)
  promotionSpots?: number;

  @Field(() => Int, {
    nullable: true,
    defaultValue: 0,
    description: 'Bottom N positions relegated',
  })
  @IsOptional()
  @IsInt()
  @Min(0)
  relegationSpots?: number;

  @Field({ nullable: true, defaultValue: true })
  @IsOptional()
  @IsBoolean()
  isActive?: boolean;
}
