import {
  FascastEpisodeCategory,
  FascastEpisodeFormat,
  FascastLanguage,
  FascastStatus,
} from '../enums';
import { FascastEpisodeOrmEntity } from '@infrastructure/persistence/postgres/entities/fascast-episode.orm-entity';

export const EPISODE_REPOSITORY = 'EPISODE_REPOSITORY';

export interface EpisodeSearchFilters {
  page?: number;
  limit?: number;
  status?: FascastStatus;
  podcastId?: string;
  season?: string;
  category?: FascastEpisodeCategory;
  format?: FascastEpisodeFormat;
  language?: FascastLanguage;
  search?: string;
  /** Sólo episodios PUBLISHED de pódcasts PUBLISHED. */
  onlyPublished?: boolean;
}

/** Puerto de persistencia de episodios. */
export interface EpisodeRepository {
  search(
    filters: EpisodeSearchFilters,
  ): Promise<{ items: FascastEpisodeOrmEntity[]; total: number }>;
  findById(id: string, onlyPublished?: boolean): Promise<FascastEpisodeOrmEntity | null>;
  findByNumber(
    podcastId: string,
    number: number,
    onlyPublished?: boolean,
  ): Promise<FascastEpisodeOrmEntity | null>;
  nextNumber(podcastId: string): Promise<number>;
  save(episode: Partial<FascastEpisodeOrmEntity>): Promise<FascastEpisodeOrmEntity>;
  delete(id: string): Promise<boolean>;
}
