import { IQueryHandler, QueryHandler } from '@nestjs/cqrs';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { GetNewsByIdQuery } from '../get-news-by-id.query';
import { NewsOrmEntity } from '@infrastructure/persistence/postgres/entities/news.orm-entity';

@QueryHandler(GetNewsByIdQuery)
export class GetNewsByIdHandler implements IQueryHandler<GetNewsByIdQuery> {
  constructor(
    @InjectRepository(NewsOrmEntity)
    private readonly repo: Repository<NewsOrmEntity>,
  ) {}

  async execute(query: GetNewsByIdQuery) {
    return this.repo.findOne({ where: { id: query.id } });
  }
}
