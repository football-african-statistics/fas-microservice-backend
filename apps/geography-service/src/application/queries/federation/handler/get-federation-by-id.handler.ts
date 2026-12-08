import { IQueryHandler, QueryHandler } from '@nestjs/cqrs';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { GetFederationByIdQuery } from '../get-federation-by-id.query';
import { FederationOrmEntity } from '@infrastructure/persistence/postgres/entities/federation.orm-entity';

@QueryHandler(GetFederationByIdQuery)
export class GetFederationByIdHandler implements IQueryHandler<GetFederationByIdQuery> {
  constructor(
    @InjectRepository(FederationOrmEntity)
    private readonly repo: Repository<FederationOrmEntity>,
  ) {}

  async execute(query: GetFederationByIdQuery) {
    return this.repo.findOne({
      where: { id: query.id },
      relations: ['confederation', 'association', 'country'],
    });
  }
}
