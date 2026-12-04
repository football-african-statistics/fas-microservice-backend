import { ObjectType, Field } from '@nestjs/graphql';
import { PlayerType } from './player.type';
import { TeamType } from './team.type';
import { CoachType } from './coach.type';

@ObjectType({ description: 'Global search results across teams-service entities' })
export class SearchResultsType {
  @Field(() => [PlayerType], { description: 'Players matching the query (by name)' })
  players!: PlayerType[];

  @Field(() => [TeamType], { description: 'Teams matching the query (by name)' })
  teams!: TeamType[];

  @Field(() => [CoachType], { description: 'Coaches matching the query (by name)' })
  coaches!: CoachType[];
}
