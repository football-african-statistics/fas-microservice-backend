import { IQueryHandler, QueryHandler } from '@nestjs/cqrs';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';

import { RefereeEvaluationOrmEntity } from '@infrastructure/persistence/postgres/entities/referee-evaluation.orm-entity';
import { RefereeEvaluationSummaryType } from '@interfaces/graphql/types/referee-evaluation.type';
import { GetRefereeEvaluationSummaryQuery } from '../get-referee-evaluation-summary.query';

/**
 * Accumulated averages of a referee's evaluations, per category and overall,
 * plus the number of evaluations. Averages are null when there are none.
 */
@QueryHandler(GetRefereeEvaluationSummaryQuery)
export class GetRefereeEvaluationSummaryHandler implements IQueryHandler<GetRefereeEvaluationSummaryQuery> {
  constructor(
    @InjectRepository(RefereeEvaluationOrmEntity)
    private readonly repo: Repository<RefereeEvaluationOrmEntity>,
  ) {}

  async execute(query: GetRefereeEvaluationSummaryQuery): Promise<RefereeEvaluationSummaryType> {
    const row = await this.repo
      .createQueryBuilder('e')
      .select('COUNT(*)', 'count')
      .addSelect('AVG(e.game_control)', 'avgGameControl')
      .addSelect('AVG(e.rule_application)', 'avgRuleApplication')
      .addSelect('AVG(e.positioning)', 'avgPositioning')
      .addSelect('AVG(e.communication)', 'avgCommunication')
      .addSelect('AVG(e.overall_score)', 'avgOverall')
      .where('e.referee_id = :refereeId', { refereeId: query.refereeId })
      .getRawOne<{
        count: string;
        avgGameControl: string | null;
        avgRuleApplication: string | null;
        avgPositioning: string | null;
        avgCommunication: string | null;
        avgOverall: string | null;
      }>();

    const round2 = (v: string | null | undefined) =>
      v == null ? undefined : Math.round(Number(v) * 100) / 100;

    return {
      refereeId: query.refereeId,
      evaluationsCount: Number(row?.count ?? 0),
      avgGameControl: round2(row?.avgGameControl),
      avgRuleApplication: round2(row?.avgRuleApplication),
      avgPositioning: round2(row?.avgPositioning),
      avgCommunication: round2(row?.avgCommunication),
      avgOverall: round2(row?.avgOverall),
    };
  }
}
