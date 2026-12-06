import { CreatePodcastHandler } from './podcast/handler/create-podcast.handler';
import { UpdatePodcastHandler } from './podcast/handler/update-podcast.handler';
import { DeletePodcastHandler } from './podcast/handler/delete-podcast.handler';
import { CreateEpisodeHandler } from './episode/handler/create-episode.handler';
import { UpdateEpisodeHandler } from './episode/handler/update-episode.handler';
import { DeleteEpisodeHandler } from './episode/handler/delete-episode.handler';
import { RequestFascastUploadHandler } from './upload/handler/request-fascast-upload.handler';

export const CommandHandlers = [
  CreatePodcastHandler,
  UpdatePodcastHandler,
  DeletePodcastHandler,
  CreateEpisodeHandler,
  UpdateEpisodeHandler,
  DeleteEpisodeHandler,
  RequestFascastUploadHandler,
];
