import { IQueryHandler, QueryHandler } from '@nestjs/cqrs';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { GetCoachTacticalAttributeByIdQuery } from '../get-coach-tactical-attribute-by-id.query';
import { CoachTacticalAttributeOrmEntity } from '../../../../infrastructure/persistence/postgres/entities/coach-tactical-attribute.orm-entity';

@QueryHandler(GetCoachTacticalAttributeByIdQuery)
export class GetCoachTacticalAttributeByIdHandler implements IQueryHandler<GetCoachTacticalAttributeByIdQuery> {
  constructor(
    @InjectRepository(CoachTacticalAttributeOrmEntity)
    private readonly repo: Repository<CoachTacticalAttributeOrmEntity>,
  ) {}

  async execute(query: GetCoachTacticalAttributeByIdQuery) {
    return this.repo.findOne({ where: { id: query.id } });
  }
}
