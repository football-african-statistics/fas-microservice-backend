import { IQueryHandler, QueryHandler } from '@nestjs/cqrs';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { GetTeamByIdQuery } from '../get-team-by-id.query';
import { TeamOrmEntity } from '../../../../infrastructure/persistence/postgres/entities/team.orm-entity';

@QueryHandler(GetTeamByIdQuery)
export class GetTeamByIdHandler implements IQueryHandler<GetTeamByIdQuery> {
  constructor(
    @InjectRepository(TeamOrmEntity)
    private readonly repo: Repository<TeamOrmEntity>,
  ) {}

  async execute(query: GetTeamByIdQuery) {
    return this.repo.findOne({ where: { id: query.id } });
  }
}
