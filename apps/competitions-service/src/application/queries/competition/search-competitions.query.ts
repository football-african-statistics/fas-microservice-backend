export class SearchCompetitionsQuery {
  constructor(
    public readonly term: string,
    public readonly limit: number = 10,
  ) {}
}
