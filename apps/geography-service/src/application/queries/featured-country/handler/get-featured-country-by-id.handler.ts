import { IQueryHandler, QueryHandler } from '@nestjs/cqrs';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { GetFeaturedCountryByIdQuery } from '../get-featured-country-by-id.query';
import { FeaturedCountryOrmEntity } from '@infrastructure/persistence/postgres/entities/featured-country.orm-entity';

@QueryHandler(GetFeaturedCountryByIdQuery)
export class GetFeaturedCountryByIdHandler implements IQueryHandler<GetFeaturedCountryByIdQuery> {
  constructor(
    @InjectRepository(FeaturedCountryOrmEntity)
    private readonly repo: Repository<FeaturedCountryOrmEntity>,
  ) {}

  async execute(query: GetFeaturedCountryByIdQuery) {
    return this.repo.findOne({ where: { id: query.id }, relations: ['country'] });
  }
}
