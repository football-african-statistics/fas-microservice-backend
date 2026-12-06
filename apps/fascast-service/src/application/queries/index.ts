import { ListPodcastsHandler } from './podcast/handler/list-podcasts.handler';
import { GetPodcastHandler } from './podcast/handler/get-podcast.handler';
import { ListEpisodesHandler } from './episode/handler/list-episodes.handler';
import { GetEpisodeHandler } from './episode/handler/get-episode.handler';
import { GetEpisodeByNumberHandler } from './episode/handler/get-episode-by-number.handler';

export const QueryHandlers = [
  ListPodcastsHandler,
  GetPodcastHandler,
  ListEpisodesHandler,
  GetEpisodeHandler,
  GetEpisodeByNumberHandler,
];
