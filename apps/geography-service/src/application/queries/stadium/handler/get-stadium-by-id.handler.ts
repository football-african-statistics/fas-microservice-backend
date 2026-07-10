import { IQueryHandler, QueryHandler } from '@nestjs/cqrs';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { GetStadiumByIdQuery } from '../get-stadium-by-id.query';
import { StadiumOrmEntity } from '../../../../infrastructure/persistence/postgres/entities/stadium.orm-entity';

@QueryHandler(GetStadiumByIdQuery)
export class GetStadiumByIdHandler implements IQueryHandler<GetStadiumByIdQuery> {
  constructor(
    @InjectRepository(StadiumOrmEntity)
    private readonly repo: Repository<StadiumOrmEntity>,
  ) {}

  async execute(query: GetStadiumByIdQuery) {
    return this.repo.findOne({ where: { id: query.id }, relations: ['city'] });
  }
}
