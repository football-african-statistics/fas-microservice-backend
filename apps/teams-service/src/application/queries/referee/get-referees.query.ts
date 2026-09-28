import { PaginatedSearchArgs } from '@fas/shared';

export class GetRefereesQuery extends PaginatedSearchArgs {
  federationId?: string;
  nationality?: string;
}
