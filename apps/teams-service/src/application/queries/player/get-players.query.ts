import { PaginatedSearchArgs } from '@fas/shared';

export class GetPlayersQuery extends PaginatedSearchArgs {
  teamId?: string;
  nationality?: string;
  position?: string;
}
