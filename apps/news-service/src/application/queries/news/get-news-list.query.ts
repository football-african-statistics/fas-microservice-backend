import { PaginatedSearchArgs } from '@fas/shared';

export class GetNewsListQuery extends PaginatedSearchArgs {
  category?: string;
  status?: string;
}
