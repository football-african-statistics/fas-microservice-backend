import { IQueryHandler, QueryHandler } from '@nestjs/cqrs';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';

import { RefereeEvaluationOrmEntity } from '@infrastructure/persistence/postgres/entities/referee-evaluation.orm-entity';
import { GetRefereeEvaluationsQuery } from '../get-referee-evaluations.query';

/** Evaluation history for a referee, most recent first. */
@QueryHandler(GetRefereeEvaluationsQuery)
export class GetRefereeEvaluationsHandler implements IQueryHandler<GetRefereeEvaluationsQuery> {
  constructor(
    @InjectRepository(RefereeEvaluationOrmEntity)
    private readonly repo: Repository<RefereeEvaluationOrmEntity>,
  ) {}

  async execute(query: GetRefereeEvaluationsQuery) {
    const rows = await this.repo.find({
      where: { refereeId: query.refereeId },
      order: { createdAt: 'DESC' },
    });
    // numeric columns come back as strings from pg; normalise for GraphQL Float.
    return rows.map((r) => ({ ...r, overallScore: Number(r.overallScore) }));
  }
}
