import { PaginatedSearchArgs } from '@fas/shared';

export class GetAgentsQuery extends PaginatedSearchArgs {
  countryCode?: string;
  licenseStatus?: string;
  nationality?: string;
}
