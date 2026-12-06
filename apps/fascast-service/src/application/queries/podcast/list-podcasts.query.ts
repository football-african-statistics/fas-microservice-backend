import { FascastLanguage, FascastStatus } from '@domain/enums';

export class ListPodcastsQuery {
  constructor(
    public readonly status?: FascastStatus,
    public readonly language?: FascastLanguage,
    public readonly onlyPublished = false,
  ) {}
}
