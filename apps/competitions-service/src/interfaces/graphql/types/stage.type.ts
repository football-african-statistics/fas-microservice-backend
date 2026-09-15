import { ObjectType, Field, ID, Int, Directive } from '@nestjs/graphql';

@ObjectType({ description: 'Competition stage entity' })
@Directive('@key(fields: "id")')
export class StageType {
  @Field(() => ID)
  id!: string;

  @Field({ description: 'Competition ID' })
  competitionId!: string;

  @Field({ description: 'Stage name' })
  name!: string;

  @Field({ description: 'Type: ROUND_ROBIN | KNOCKOUT | GROUP' })
  stageType!: string;

  @Field(() => Int, { description: 'Sort order for display' })
  sortOrder!: number;

  @Field(() => Int, { description: 'Top N positions promoted' })
  promotionSpots!: number;

  @Field(() => Int, { description: 'Bottom N positions relegated' })
  relegationSpots!: number;

  @Field({ description: 'Whether the stage is active' })
  isActive!: boolean;

  @Field({ description: 'Creation date' })
  createdAt!: Date;
}
