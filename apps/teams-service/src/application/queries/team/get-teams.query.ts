import { PaginatedSearchArgs } from '@fas/shared';

export class GetTeamsQuery extends PaginatedSearchArgs {
  federationId?: string;
  isNationalTeam?: boolean;
}
