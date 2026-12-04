import { IQueryHandler, QueryHandler } from '@nestjs/cqrs';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { GetSeasonByIdQuery } from '../get-season-by-id.query';
import { SeasonOrmEntity } from '@infrastructure/persistence/postgres/entities/season.orm-entity';

@QueryHandler(GetSeasonByIdQuery)
export class GetSeasonByIdHandler implements IQueryHandler<GetSeasonByIdQuery> {
  constructor(
    @InjectRepository(SeasonOrmEntity)
    private readonly repo: Repository<SeasonOrmEntity>,
  ) {}

  async execute(query: GetSeasonByIdQuery) {
    return this.repo.findOne({ where: { id: query.id } });
  }
}
