export class GetPodcastQuery {
  constructor(
    public readonly id: string,
    public readonly onlyPublished = false,
  ) {}
}
