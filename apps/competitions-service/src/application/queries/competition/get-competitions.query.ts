import { PaginatedSearchArgs } from '@fas/shared';

export class GetCompetitionsQuery extends PaginatedSearchArgs {
  divisionLevel?: number;
  international?: boolean;
  countryCode?: string;
}
