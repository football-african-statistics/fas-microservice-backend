import { IQueryHandler, QueryHandler } from '@nestjs/cqrs';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { GetMyTeamsQuery } from '../get-my-teams.query';
import { TeamOrmEntity } from '@infrastructure/persistence/postgres/entities/team.orm-entity';

@QueryHandler(GetMyTeamsQuery)
export class GetMyTeamsHandler implements IQueryHandler<GetMyTeamsQuery> {
  constructor(
    @InjectRepository(TeamOrmEntity)
    private readonly repo: Repository<TeamOrmEntity>,
  ) {}

  async execute(query: GetMyTeamsQuery): Promise<TeamOrmEntity[]> {
    return this.repo.find({
      where: { userId: query.userId },
      order: { name: 'ASC' },
    });
  }
}
