import { Resolver, ResolveField, Parent } from '@nestjs/graphql';

import { RefereeMatchHistoryType } from '@interfaces/graphql/types/referee-match-history.type';
import { TeamReference } from '@interfaces/graphql/types/references.type';

/**
 * Field resolver for RefereeMatchHistoryType: exposes the home/away teams as
 * federated references so the gateway can hydrate their names via the teams
 * subgraph. The list itself is produced by `refereeMatchHistory` in
 * referee-assignment.resolver.ts.
 */
@Resolver(() => RefereeMatchHistoryType)
export class RefereeMatchHistoryResolver {
  @ResolveField(() => TeamReference, {
    description: 'Home team entity (resolved by teams subgraph)',
  })
  homeTeam(@Parent() row: RefereeMatchHistoryType): TeamReference {
    return { id: row.homeTeamId };
  }

  @ResolveField(() => TeamReference, {
    description: 'Away team entity (resolved by teams subgraph)',
  })
  awayTeam(@Parent() row: RefereeMatchHistoryType): TeamReference {
    return { id: row.awayTeamId };
  }
}
