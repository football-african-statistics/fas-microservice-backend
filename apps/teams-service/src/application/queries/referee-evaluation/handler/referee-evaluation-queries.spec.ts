import { Test, TestingModule } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { GetRefereeEvaluationsHandler } from './get-referee-evaluations.handler';
import { GetRefereeEvaluationsQuery } from '../get-referee-evaluations.query';
import { GetRefereeEvaluationSummaryHandler } from './get-referee-evaluation-summary.handler';
import { GetRefereeEvaluationSummaryQuery } from '../get-referee-evaluation-summary.query';
import { RefereeEvaluationOrmEntity } from '@infrastructure/persistence/postgres/entities/referee-evaluation.orm-entity';

describe('Referee evaluation query handlers', () => {
  let history: GetRefereeEvaluationsHandler;
  let summary: GetRefereeEvaluationSummaryHandler;
  let repo: any;
  let qb: any;

  beforeEach(async () => {
    qb = {
      select: jest.fn().mockReturnThis(),
      addSelect: jest.fn().mockReturnThis(),
      where: jest.fn().mockReturnThis(),
      getRawOne: jest.fn(),
    };
    repo = { find: jest.fn(), createQueryBuilder: jest.fn(() => qb) };
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        GetRefereeEvaluationsHandler,
        GetRefereeEvaluationSummaryHandler,
        { provide: getRepositoryToken(RefereeEvaluationOrmEntity), useValue: repo },
      ],
    }).compile();
    history = module.get(GetRefereeEvaluationsHandler);
    summary = module.get(GetRefereeEvaluationSummaryHandler);
  });

  it('history returns evaluations most recent first with numeric overallScore', async () => {
    repo.find.mockResolvedValue([{ id: 'e-1', overallScore: '7.50' }]);
    const res = await history.execute(new GetRefereeEvaluationsQuery('ref-1'));
    expect(repo.find).toHaveBeenCalledWith({
      where: { refereeId: 'ref-1' },
      order: { createdAt: 'DESC' },
    });
    expect(res[0].overallScore).toBe(7.5);
    expect(typeof res[0].overallScore).toBe('number');
  });

  it('summary computes rounded averages and count', async () => {
    qb.getRawOne.mockResolvedValue({
      count: '4',
      avgGameControl: '7.6666',
      avgRuleApplication: '8',
      avgPositioning: '6.5',
      avgCommunication: '7',
      avgOverall: '7.2916',
    });
    const res = await summary.execute(new GetRefereeEvaluationSummaryQuery('ref-1'));
    expect(res.evaluationsCount).toBe(4);
    expect(res.avgGameControl).toBe(7.67);
    expect(res.avgOverall).toBe(7.29);
  });

  it('summary returns undefined averages when there are no evaluations', async () => {
    qb.getRawOne.mockResolvedValue({
      count: '0',
      avgGameControl: null,
      avgRuleApplication: null,
      avgPositioning: null,
      avgCommunication: null,
      avgOverall: null,
    });
    const res = await summary.execute(new GetRefereeEvaluationSummaryQuery('ref-1'));
    expect(res.evaluationsCount).toBe(0);
    expect(res.avgOverall).toBeUndefined();
  });
});
