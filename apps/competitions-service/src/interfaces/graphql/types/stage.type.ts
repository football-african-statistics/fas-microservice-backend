import { ObjectType, Field, ID, Int, Directive } from '@nestjs/graphql';
import { StageType as StageTypeEnum } from '@fas/shared';

@ObjectType({ description: 'Competition stage entity' })
@Directive('@key(fields: "id")')
export class StageType {
  @Field(() => ID)
  id!: string;

  @Field({ description: 'Competition ID' })
  competitionId!: string;

  @Field({ description: 'Stage name' })
  name!: string;

  @Field(() => StageTypeEnum, { description: 'Stage format' })
  stageType!: StageTypeEnum;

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
