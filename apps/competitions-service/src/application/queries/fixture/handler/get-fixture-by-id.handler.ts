import { IQueryHandler, QueryHandler } from '@nestjs/cqrs';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { GetFixtureByIdQuery } from '../get-fixture-by-id.query';
import { FixtureOrmEntity } from '@infrastructure/persistence/postgres/entities/fixture.orm-entity';

@QueryHandler(GetFixtureByIdQuery)
export class GetFixtureByIdHandler implements IQueryHandler<GetFixtureByIdQuery> {
  constructor(
    @InjectRepository(FixtureOrmEntity)
    private readonly repo: Repository<FixtureOrmEntity>,
  ) {}

  async execute(query: GetFixtureByIdQuery) {
    return this.repo.findOne({ where: { id: query.id } });
  }
}
