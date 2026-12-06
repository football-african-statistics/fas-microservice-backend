export class GetEpisodeByNumberQuery {
  constructor(
    public readonly podcastId: string,
    public readonly number: number,
    public readonly onlyPublished = false,
  ) {}
}
