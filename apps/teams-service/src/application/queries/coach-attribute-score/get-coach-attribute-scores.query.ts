import { PaginationArgs } from '@fas/shared';

export class GetCoachAttributeScoresQuery extends PaginationArgs {
  coachId?: string;
  attributeId?: string;
}
