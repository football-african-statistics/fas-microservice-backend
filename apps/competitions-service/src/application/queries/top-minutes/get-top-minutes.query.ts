export class GetTopMinutesQuery {
  constructor(
    public readonly stageId: string,
    public readonly limit: number = 20,
  ) {}
}
