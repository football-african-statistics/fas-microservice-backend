import { IQueryHandler, QueryHandler } from '@nestjs/cqrs';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { buildPaginationMeta } from '@fas/shared';
import { GetAssociationsQuery } from '../get-associations.query';
import { AssociationOrmEntity } from '../../../../infrastructure/persistence/postgres/entities/association.orm.entity';

@QueryHandler(GetAssociationsQuery)
export class GetAssociationsHandler implements IQueryHandler<GetAssociationsQuery> {
  constructor(
    @InjectRepository(AssociationOrmEntity)
    private readonly repo: Repository<AssociationOrmEntity>,
  ) {}

  async execute(query: GetAssociationsQuery) {
    const { page, limit } = query;
    const [items, total] = await this.repo.findAndCount({
      skip: (page - 1) * limit,
      take: limit,
      order: { name: 'ASC' },
      relations: ['confederation'],
    });
    return { items, meta: buildPaginationMeta(total, page, limit) };
  }
}
