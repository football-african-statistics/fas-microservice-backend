import { InputType, Field, ID, Int } from '@nestjs/graphql';
import { IsUUID, ArrayMinSize, IsOptional, IsInt, IsIn } from 'class-validator';

@InputType()
export class GenerateCupBracketInput {
  @Field(() => ID)
  @IsUUID()
  stageId!: string;

  @Field(() => [ID], { description: 'Teams entering the cup' })
  @ArrayMinSize(2)
  @IsUUID('all', { each: true })
  teamIds!: string[];

  @Field(() => Int, {
    nullable: true,
    defaultValue: 1,
    description: 'Legs per tie: 1 (single) or 2 (home-and-away)',
  })
  @IsOptional()
  @IsInt()
  @IsIn([1, 2])
  legs?: number;
}
