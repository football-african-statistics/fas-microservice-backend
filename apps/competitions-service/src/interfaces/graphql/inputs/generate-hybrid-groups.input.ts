import { InputType, Field, ID, Int } from '@nestjs/graphql';
import {
  IsUUID,
  ArrayMinSize,
  IsString,
  IsOptional,
  IsInt,
  Min,
  ValidateNested,
  Length,
} from 'class-validator';
import { Type } from 'class-transformer';

@InputType()
export class HybridGroupInput {
  @Field({ description: 'Group name, e.g. "Group A"' })
  @IsString()
  @Length(1, 100)
  name!: string;

  @Field(() => [ID], { description: 'Teams in this group (mini-league)' })
  @ArrayMinSize(2)
  @IsUUID('all', { each: true })
  teamIds!: string[];

  @Field(() => Int, { nullable: true, defaultValue: 2, description: 'Top N that qualify' })
  @IsOptional()
  @IsInt()
  @Min(1)
  qualifiers?: number;
}

@InputType()
export class GenerateHybridGroupsInput {
  @Field(() => ID)
  @IsUUID()
  competitionId!: string;

  @Field(() => [HybridGroupInput])
  @ArrayMinSize(1)
  @ValidateNested({ each: true })
  @Type(() => HybridGroupInput)
  groups!: HybridGroupInput[];
}
