import { registerEnumType } from '@nestjs/graphql';

export enum MatchStatus {
  SCHEDULED = 'SCHEDULED',
  LIVE = 'LIVE',
  FINISHED = 'FINISHED',
  POSTPONED = 'POSTPONED',
  CANCELLED = 'CANCELLED',
}

registerEnumType(MatchStatus, {
  name: 'MatchStatus',
  description: 'Current status of a football match',
});
