import { IQueryHandler, QueryHandler } from '@nestjs/cqrs';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { GetCoachAttributeScoreByIdQuery } from '../get-coach-attribute-score-by-id.query';
import { CoachAttributeScoreOrmEntity } from '../../../../infrastructure/persistence/postgres/entities/coach-attribute-score.orm-entity';

@QueryHandler(GetCoachAttributeScoreByIdQuery)
export class GetCoachAttributeScoreByIdHandler implements IQueryHandler<GetCoachAttributeScoreByIdQuery> {
  constructor(
    @InjectRepository(CoachAttributeScoreOrmEntity)
    private readonly repo: Repository<CoachAttributeScoreOrmEntity>,
  ) {}

  async execute(query: GetCoachAttributeScoreByIdQuery) {
    return this.repo.findOne({
      where: { id: query.id },
      relations: ['coach', 'attribute'],
    });
  }
}
