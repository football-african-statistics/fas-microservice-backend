import { IQueryHandler, QueryHandler } from '@nestjs/cqrs';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { GetStandingsQuery } from '../get-standings.query';
import { StandingOrmEntity } from '@infrastructure/persistence/postgres/entities/standing.orm-entity';

@QueryHandler(GetStandingsQuery)
export class GetStandingsHandler implements IQueryHandler<GetStandingsQuery> {
  constructor(
    @InjectRepository(StandingOrmEntity)
    private readonly repo: Repository<StandingOrmEntity>,
  ) {}

  async execute(query: GetStandingsQuery) {
    return this.repo.find({
      where: { stageId: query.stageId },
      order: { points: 'DESC', goalDifference: 'DESC', goalsFor: 'DESC' },
    });
  }
}
