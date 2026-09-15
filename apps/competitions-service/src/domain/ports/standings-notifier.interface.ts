export interface StandingsUpdatedPayload {
  stageId: string;
  competitionId?: string;
  seasonId?: string;
}

export interface StandingsNotifier {
  notifyStandingsUpdated(payload: StandingsUpdatedPayload): Promise<void>;
}

export const STANDINGS_NOTIFIER = 'STANDINGS_NOTIFIER';
