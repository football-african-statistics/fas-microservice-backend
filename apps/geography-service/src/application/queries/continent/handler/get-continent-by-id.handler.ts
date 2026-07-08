import { IQueryHandler, QueryHandler } from '@nestjs/cqrs';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { GetContinentByIdQuery } from '../get-continent-by-id.query';
import { ContinentOrmEntity } from '../../../../infrastructure/persistence/postgres/entities/continent.orm-entity';

@QueryHandler(GetContinentByIdQuery)
export class GetContinentByIdHandler implements IQueryHandler<GetContinentByIdQuery> {
  constructor(
    @InjectRepository(ContinentOrmEntity)
    private readonly repository: Repository<ContinentOrmEntity>,
  ) {}

  async execute(query: GetContinentByIdQuery) {
    return this.repository.findOne({ where: { id: query.id } });
  }
}
