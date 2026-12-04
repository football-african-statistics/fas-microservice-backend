import { IQueryHandler, QueryHandler } from '@nestjs/cqrs';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { GetMatchEventByIdQuery } from '../get-match-event-by-id.query';
import { MatchEventOrmEntity } from '@infrastructure/persistence/postgres/entities/match-event.orm-entity';

@QueryHandler(GetMatchEventByIdQuery)
export class GetMatchEventByIdHandler implements IQueryHandler<GetMatchEventByIdQuery> {
  constructor(
    @InjectRepository(MatchEventOrmEntity)
    private readonly repo: Repository<MatchEventOrmEntity>,
  ) {}

  async execute(query: GetMatchEventByIdQuery) {
    return this.repo.findOne({ where: { id: query.id } });
  }
}
