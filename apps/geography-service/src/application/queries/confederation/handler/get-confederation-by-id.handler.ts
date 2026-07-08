import { IQueryHandler, QueryHandler } from '@nestjs/cqrs';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { GetConfederationByIdQuery } from '../get-confederation-by-id.query';
import { ConfederationOrmEntity } from '../../../../infrastructure/persistence/postgres/entities/confederation.orm-entity';

@QueryHandler(GetConfederationByIdQuery)
export class GetConfederationByIdHandler implements IQueryHandler<GetConfederationByIdQuery> {
  constructor(
    @InjectRepository(ConfederationOrmEntity)
    private readonly repo: Repository<ConfederationOrmEntity>,
  ) {}

  async execute(query: GetConfederationByIdQuery) {
    return this.repo.findOne({ where: { id: query.id } });
  }
}
