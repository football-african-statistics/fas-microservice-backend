import { PaginatedSearchArgs } from '@fas/shared';

export class GetAcademiesQuery extends PaginatedSearchArgs {
  countryCode?: string;
  gender?: string;
  age?: number;
}
