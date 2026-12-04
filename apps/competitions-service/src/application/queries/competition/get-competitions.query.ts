import { PaginatedSearchArgs } from '@fas/shared';

export class GetCompetitionsQuery extends PaginatedSearchArgs {
  seasonId?: string;
  divisionLevel?: number;
  international?: boolean;
  countryCode?: string;
}
