import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { FascastStatus } from '@domain/enums';
import {
  EpisodeRepository,
  EpisodeSearchFilters,
} from '@domain/ports/episode-repository.interface';
import { FascastEpisodeOrmEntity } from '@infrastructure/persistence/postgres/entities/fascast-episode.orm-entity';
import { FascastPodcastOrmEntity } from '@infrastructure/persistence/postgres/entities/fascast-podcast.orm-entity';

/** Adaptador TypeORM del puerto EpisodeRepository. */
@Injectable()
export class EpisodeTypeOrmRepository implements EpisodeRepository {
  constructor(
    @InjectRepository(FascastEpisodeOrmEntity)
    private readonly repo: Repository<FascastEpisodeOrmEntity>,
  ) {}

  async search(filters: EpisodeSearchFilters) {
    const page = filters.page ?? 1;
    const limit = Math.min(filters.limit ?? 20, 100);
    const qb = this.repo.createQueryBuilder('e');

    if (filters.onlyPublished) {
      qb.innerJoin(FascastPodcastOrmEntity, 'p', 'p.podcast_id = e.podcast_id');
      qb.andWhere('e.status = :publicStatus', { publicStatus: FascastStatus.PUBLISHED });
      qb.andWhere('p.status = :podcastStatus', { podcastStatus: FascastStatus.PUBLISHED });
    } else if (filters.status) {
      qb.andWhere('e.status = :status', { status: filters.status });
    }
    if (filters.podcastId)
      qb.andWhere('e.podcastId = :podcastId', { podcastId: filters.podcastId });
    if (filters.season) qb.andWhere('e.season = :season', { season: filters.season });
    if (filters.category) qb.andWhere('e.category = :category', { category: filters.category });
    if (filters.format) qb.andWhere('e.format = :format', { format: filters.format });
    if (filters.language) qb.andWhere('e.language = :language', { language: filters.language });
    if (filters.search) {
      qb.andWhere('(LOWER(e.title) LIKE :q OR LOWER(e.description) LIKE :q)', {
        q: `%${filters.search.toLowerCase()}%`,
      });
    }

    qb.orderBy('e.publishedAt', 'DESC').addOrderBy('e.createdAt', 'DESC');
    qb.skip((page - 1) * limit).take(limit);
    const [items, total] = await qb.getManyAndCount();
    return { items, total };
  }

  async findById(id: string, onlyPublished = false) {
    const where = onlyPublished ? { id, status: FascastStatus.PUBLISHED } : { id };
    const episode = await this.repo.findOne({ where });
    if (!episode || !onlyPublished) return episode;

    const podcast = await this.repo.manager.findOne(FascastPodcastOrmEntity, {
      where: { id: episode.podcastId, status: FascastStatus.PUBLISHED },
    });
    return podcast ? episode : null;
  }

  async findByNumber(podcastId: string, number: number, onlyPublished = false) {
    const where = onlyPublished
      ? { podcastId, number, status: FascastStatus.PUBLISHED }
      : { podcastId, number };
    const episode = await this.repo.findOne({ where });
    if (!episode || !onlyPublished) return episode;

    const podcast = await this.repo.manager.findOne(FascastPodcastOrmEntity, {
      where: { id: episode.podcastId, status: FascastStatus.PUBLISHED },
    });
    return podcast ? episode : null;
  }

  async nextNumber(podcastId: string) {
    const raw = await this.repo
      .createQueryBuilder('e')
      .select('MAX(e.number)', 'max')
      .where('e.podcastId = :podcastId', { podcastId })
      .getRawOne<{ max: number | null }>();
    return (raw?.max ?? 0) + 1;
  }

  save(episode: Partial<FascastEpisodeOrmEntity>) {
    return this.repo.save(episode);
  }

  async delete(id: string) {
    const res = await this.repo.delete(id);
    return (res.affected ?? 0) > 0;
  }
}
