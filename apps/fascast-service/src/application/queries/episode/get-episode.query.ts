export class GetEpisodeQuery {
  constructor(
    public readonly id: string,
    public readonly onlyPublished = false,
  ) {}
}
