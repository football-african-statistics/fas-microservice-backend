import { PaginatedSearchArgs } from '@fas/shared';

export class GetCoachesQuery extends PaginatedSearchArgs {
  nationality?: string;
}
