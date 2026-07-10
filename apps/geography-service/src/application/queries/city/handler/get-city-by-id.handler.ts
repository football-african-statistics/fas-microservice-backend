import { IQueryHandler, QueryHandler } from '@nestjs/cqrs';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { GetCityByIdQuery } from '../get-city-by-id.query';
import { CityOrmEntity } from '../../../../infrastructure/persistence/postgres/entities/city.orm-entity';

@QueryHandler(GetCityByIdQuery)
export class GetCityByIdHandler implements IQueryHandler<GetCityByIdQuery> {
  constructor(
    @InjectRepository(CityOrmEntity)
    private readonly repo: Repository<CityOrmEntity>,
  ) {}

  async execute(query: GetCityByIdQuery) {
    return this.repo.findOne({ where: { id: query.id }, relations: ['country'] });
  }
}
