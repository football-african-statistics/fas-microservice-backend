export class GetTeamFormQuery {
  constructor(
    public readonly stageId: string,
    public readonly teamId: string,
    public readonly last: number = 5,
  ) {}
}
