import { InputType, Field, ID } from '@nestjs/graphql';
import { IsUUID, ArrayMinSize } from 'class-validator';

@InputType()
export class GenerateLeagueScheduleInput {
  @Field(() => ID)
  @IsUUID()
  stageId!: string;

  @Field(() => [ID], { description: 'Team IDs participating in the league' })
  @ArrayMinSize(2)
  @IsUUID('all', { each: true })
  teamIds!: string[];
}
