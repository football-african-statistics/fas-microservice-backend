import { IQueryHandler, QueryHandler } from '@nestjs/cqrs';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { GetCoachByIdQuery } from '../get-coach-by-id.query';
import { CoachOrmEntity } from '../../../../infrastructure/persistence/postgres/entities/coach.orm-entity';

@QueryHandler(GetCoachByIdQuery)
export class GetCoachByIdHandler implements IQueryHandler<GetCoachByIdQuery> {
  constructor(
    @InjectRepository(CoachOrmEntity)
    private readonly repo: Repository<CoachOrmEntity>,
  ) {}

  async execute(query: GetCoachByIdQuery) {
    return this.repo.findOne({ where: { id: query.id }, relations: ['currentTeam', 'history'] });
  }
}
