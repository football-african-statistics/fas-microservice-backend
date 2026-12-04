import { IQueryHandler, QueryHandler } from '@nestjs/cqrs';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { buildPaginationMeta } from '@fas/shared';
import { GetCoachAttributeScoresQuery } from '../get-coach-attribute-scores.query';
import { CoachAttributeScoreOrmEntity } from '@infrastructure/persistence/postgres/entities/coach-attribute-score.orm-entity';

@QueryHandler(GetCoachAttributeScoresQuery)
export class GetCoachAttributeScoresHandler implements IQueryHandler<GetCoachAttributeScoresQuery> {
  constructor(
    @InjectRepository(CoachAttributeScoreOrmEntity)
    private readonly repo: Repository<CoachAttributeScoreOrmEntity>,
  ) {}

  async execute(query: GetCoachAttributeScoresQuery) {
    const { page, limit, coachId, attributeId } = query;
    const base: Record<string, unknown> = {};
    if (coachId) base.coachId = coachId;
    if (attributeId) base.attributeId = attributeId;
    const [items, total] = await this.repo.findAndCount({
      where: Object.keys(base).length ? base : undefined,
      skip: (page - 1) * limit,
      take: limit,
      order: { createdAt: 'DESC' },
      relations: ['coach', 'attribute'],
    });
    return { items, meta: buildPaginationMeta(total, page, limit) };
  }
}
