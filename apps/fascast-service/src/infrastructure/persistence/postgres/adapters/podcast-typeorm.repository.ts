import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { FascastLanguage, FascastStatus } from '@domain/enums';
import { PodcastRepository } from '@domain/ports/podcast-repository.interface';
import { FascastPodcastOrmEntity } from '@infrastructure/persistence/postgres/entities/fascast-podcast.orm-entity';

/** Adaptador TypeORM del puerto PodcastRepository. */
@Injectable()
export class PodcastTypeOrmRepository implements PodcastRepository {
  constructor(
    @InjectRepository(FascastPodcastOrmEntity)
    private readonly repo: Repository<FascastPodcastOrmEntity>,
  ) {}

  findAll(status?: FascastStatus, language?: FascastLanguage) {
    const where: Partial<FascastPodcastOrmEntity> = {};
    if (status) where.status = status;
    if (language) where.language = language;
    return this.repo.find({ where, order: { createdAt: 'DESC' } });
  }

  findById(id: string, onlyPublished = false) {
    const where = onlyPublished ? { id, status: FascastStatus.PUBLISHED } : { id };
    return this.repo.findOne({ where });
  }

  findBySlug(slug: string) {
    return this.repo.findOne({ where: { slug } });
  }

  save(podcast: Partial<FascastPodcastOrmEntity>) {
    return this.repo.save(podcast);
  }

  async delete(id: string) {
    const res = await this.repo.delete(id);
    return (res.affected ?? 0) > 0;
  }
}
