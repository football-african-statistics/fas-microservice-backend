import { PaginationArgs } from '@fas/shared';

export class GetUserSubscriptionsQuery extends PaginationArgs {
  userId!: string;
}
