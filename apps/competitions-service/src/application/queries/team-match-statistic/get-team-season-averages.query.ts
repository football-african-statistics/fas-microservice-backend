export class GetTeamSeasonAveragesQuery {
  constructor(
    public readonly seasonId: string,
    public readonly teamId: string,
  ) {}
}
