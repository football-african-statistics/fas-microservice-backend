import { PaginationArgs } from '@fas/shared';

export class GetMatchesQuery extends PaginationArgs {
  fixtureId?: string;
  stageId?: string;
  competitionId?: string;
  teamId?: string;
  status?: string;
  dateFrom?: Date;
  dateTo?: Date;
}
