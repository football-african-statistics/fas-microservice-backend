import { FascastLanguage, FascastStatus } from '../enums';
import { FascastPodcastOrmEntity } from '@infrastructure/persistence/postgres/entities/fascast-podcast.orm-entity';

export const PODCAST_REPOSITORY = 'PODCAST_REPOSITORY';

/**
 * Puerto de persistencia de pódcasts. El dominio no conoce TypeORM: el
 * adaptador TypeORM vive en infrastructure/persistence/postgres/adapters.
 */
export interface PodcastRepository {
  findAll(status?: FascastStatus, language?: FascastLanguage): Promise<FascastPodcastOrmEntity[]>;
  findById(id: string, onlyPublished?: boolean): Promise<FascastPodcastOrmEntity | null>;
  findBySlug(slug: string): Promise<FascastPodcastOrmEntity | null>;
  save(podcast: Partial<FascastPodcastOrmEntity>): Promise<FascastPodcastOrmEntity>;
  delete(id: string): Promise<boolean>;
}
