export class GetPlayerSeasonStatsQuery {
  constructor(
    public readonly seasonId: string,
    public readonly playerId: string,
  ) {}
}
