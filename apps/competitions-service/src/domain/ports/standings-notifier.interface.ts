export interface StandingsUpdatedPayload {
  /** Stage recalculada. Ausente cuando la notificación es a nivel competición
   *  (señal de "recálculo completo terminado"). */
  stageId?: string;
  competitionId?: string;
  seasonId?: string;
}

export interface StandingsNotifier {
  notifyStandingsUpdated(payload: StandingsUpdatedPayload): Promise<void>;
}

export const STANDINGS_NOTIFIER = 'STANDINGS_NOTIFIER';
