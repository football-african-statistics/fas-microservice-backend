import { EpisodeSearchFilters } from '@domain/ports/episode-repository.interface';

export class ListEpisodesQuery {
  constructor(public readonly filters: EpisodeSearchFilters) {}
}
