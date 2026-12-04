export class GetTopAssistsQuery {
  constructor(
    public readonly stageId: string,
    public readonly limit: number = 20,
  ) {}
}
