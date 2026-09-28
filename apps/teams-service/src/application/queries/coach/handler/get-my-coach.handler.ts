import { IQueryHandler, QueryHandler } from '@nestjs/cqrs';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { GetMyCoachQuery } from '../get-my-coach.query';
import { CoachOrmEntity } from '@infrastructure/persistence/postgres/entities/coach.orm-entity';

@QueryHandler(GetMyCoachQuery)
export class GetMyCoachHandler implements IQueryHandler<GetMyCoachQuery> {
  constructor(
    @InjectRepository(CoachOrmEntity)
    private readonly repo: Repository<CoachOrmEntity>,
  ) {}

  async execute(query: GetMyCoachQuery): Promise<CoachOrmEntity | null> {
    return this.repo.findOne({
      where: { userId: query.userId },
      relations: ['currentTeam', 'history'],
    });
  }
}
