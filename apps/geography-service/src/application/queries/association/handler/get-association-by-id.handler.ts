import { IQueryHandler, QueryHandler } from '@nestjs/cqrs';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { GetAssociationByIdQuery } from '../get-association-by-id.query';
import { AssociationOrmEntity } from '../../../../infrastructure/persistence/postgres/entities/association.orm.entity';

@QueryHandler(GetAssociationByIdQuery)
export class GetAssociationByIdHandler implements IQueryHandler<GetAssociationByIdQuery> {
  constructor(
    @InjectRepository(AssociationOrmEntity)
    private readonly repo: Repository<AssociationOrmEntity>,
  ) {}

  async execute(query: GetAssociationByIdQuery) {
    return this.repo.findOne({ where: { id: query.id }, relations: ['confederation'] });
  }
}
