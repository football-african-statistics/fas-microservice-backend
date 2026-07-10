import { IQueryHandler, QueryHandler } from '@nestjs/cqrs';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { GetCoachHistoryByIdQuery } from '../get-coach-history-by-id.query';
import { CoachHistoryOrmEntity } from '../../../../infrastructure/persistence/postgres/entities/coach-history.orm-entity';

@QueryHandler(GetCoachHistoryByIdQuery)
export class GetCoachHistoryByIdHandler implements IQueryHandler<GetCoachHistoryByIdQuery> {
  constructor(
    @InjectRepository(CoachHistoryOrmEntity)
    private readonly repo: Repository<CoachHistoryOrmEntity>,
  ) {}

  async execute(query: GetCoachHistoryByIdQuery) {
    return this.repo.findOne({ where: { id: query.id } });
  }
}
