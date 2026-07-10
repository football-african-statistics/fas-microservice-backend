import { IQueryHandler, QueryHandler } from '@nestjs/cqrs';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { GetFeaturedTeamByIdQuery } from '../get-featured-team-by-id.query';
import { FeaturedTeamOrmEntity } from '../../../../infrastructure/persistence/postgres/entities/featured-team.orm-entity';

@QueryHandler(GetFeaturedTeamByIdQuery)
export class GetFeaturedTeamByIdHandler implements IQueryHandler<GetFeaturedTeamByIdQuery> {
  constructor(
    @InjectRepository(FeaturedTeamOrmEntity)
    private readonly repo: Repository<FeaturedTeamOrmEntity>,
  ) {}

  async execute(query: GetFeaturedTeamByIdQuery) {
    return this.repo.findOne({ where: { id: query.id }, relations: ['team'] });
  }
}
