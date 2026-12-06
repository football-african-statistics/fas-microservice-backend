import { Inject, Injectable } from '@nestjs/common';
import { FASCAST_STORAGE, FascastStorage } from '@domain/ports/fascast-storage.interface';
import { FascastEpisodeOrmEntity } from '@infrastructure/persistence/postgres/entities/fascast-episode.orm-entity';
import { FascastPodcastOrmEntity } from '@infrastructure/persistence/postgres/entities/fascast-podcast.orm-entity';

/**
 * Enriquecimiento de lectura: añade URLs firmadas de corta duración a las
 * entidades. Es una preocupación de aplicación (no de dominio) que comparten
 * todos los handlers de query.
 */
@Injectable()
export class FascastMediaService {
  constructor(
    @Inject(FASCAST_STORAGE)
    private readonly storage: FascastStorage,
  ) {}

  async episode(episode: FascastEpisodeOrmEntity) {
    const [audioUrl, videoUrl, coverUrl] = await Promise.all([
      this.storage.sign(episode.audioKey),
      this.storage.sign(episode.videoKey),
      this.storage.sign(episode.coverKey),
    ]);
    return { ...episode, audioUrl, videoUrl, coverUrl };
  }

  async episodeOrNull(episode: FascastEpisodeOrmEntity | null) {
    return episode ? this.episode(episode) : null;
  }

  async podcast(podcast: FascastPodcastOrmEntity) {
    const coverUrl = await this.storage.sign(podcast.coverKey);
    return { ...podcast, coverUrl };
  }
}
