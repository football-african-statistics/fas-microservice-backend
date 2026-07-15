import { IQueryHandler, QueryHandler } from '@nestjs/cqrs';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { GetRefereeByIdQuery } from '../get-referee-by-id.query';
import { RefereeOrmEntity } from '../../../../infrastructure/persistence/postgres/entities/referee.orm-entity';

@QueryHandler(GetRefereeByIdQuery)
export class GetRefereeByIdHandler implements IQueryHandler<GetRefereeByIdQuery> {
  constructor(
    @InjectRepository(RefereeOrmEntity)
    private readonly repo: Repository<RefereeOrmEntity>,
  ) {}

  async execute(query: GetRefereeByIdQuery) {
    return this.repo.findOne({ where: { id: query.id } });
  }
}
