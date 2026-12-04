import { ObjectType, Field, ID, Int } from '@nestjs/graphql';

@ObjectType({ description: 'Result of generating hybrid group stages' })
export class HybridGroupsResultType {
  @Field(() => ID)
  competitionId!: string;

  @Field(() => Int, { description: 'Number of group stages created' })
  groupsCreated!: number;
}

@ObjectType({ description: 'Result of generating the hybrid knockout stage' })
export class HybridKnockoutResultType {
  @Field(() => ID)
  competitionId!: string;

  @Field(() => ID, { description: 'The created/reused knockout stage' })
  knockoutStageId!: string;
}
