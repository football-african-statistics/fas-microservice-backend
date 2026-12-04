import { Test, TestingModule } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { PublishRefereeCrewHandler } from './publish-referee-crew.handler';
import { PublishRefereeCrewCommand } from '../publish-referee-crew.command';
import { RemoveRefereeAssignmentHandler } from './remove-referee-assignment.handler';
import { RemoveRefereeAssignmentCommand } from '../remove-referee-assignment.command';
import { GetMatchRefereeCrewHandler } from '@application/queries/referee-assignment/handler/get-match-referee-crew.handler';
import { GetMatchRefereeCrewQuery } from '@application/queries/referee-assignment/get-match-referee-crew.query';
import { GetRefereeMatchHistoryHandler } from '@application/queries/referee-assignment/handler/get-referee-match-history.handler';
import { GetRefereeMatchHistoryQuery } from '@application/queries/referee-assignment/get-referee-match-history.query';
import { MatchRefereeAssignmentOrmEntity } from '@infrastructure/persistence/postgres/entities/match-referee-assignment.orm-entity';

describe('Referee assignment publish/remove/queries', () => {
  let publish: PublishRefereeCrewHandler;
  let remove: RemoveRefereeAssignmentHandler;
  let crew: GetMatchRefereeCrewHandler;
  let history: GetRefereeMatchHistoryHandler;
  let repo: any;

  beforeEach(async () => {
    repo = {
      update: jest.fn(),
      delete: jest.fn(),
      find: jest.fn(),
    };
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        PublishRefereeCrewHandler,
        RemoveRefereeAssignmentHandler,
        GetMatchRefereeCrewHandler,
        GetRefereeMatchHistoryHandler,
        { provide: getRepositoryToken(MatchRefereeAssignmentOrmEntity), useValue: repo },
      ],
    }).compile();
    publish = module.get(PublishRefereeCrewHandler);
    remove = module.get(RemoveRefereeAssignmentHandler);
    crew = module.get(GetMatchRefereeCrewHandler);
    history = module.get(GetRefereeMatchHistoryHandler);
  });

  it('publish flips RESTRICTED -> PUBLISHED and returns the count', async () => {
    repo.update.mockResolvedValue({ affected: 3 });
    const n = await publish.execute(new PublishRefereeCrewCommand('m-1'));
    expect(repo.update).toHaveBeenCalledWith(
      { matchId: 'm-1', status: 'RESTRICTED' },
      { status: 'PUBLISHED' },
    );
    expect(n).toBe(3);
  });

  it('publish returns 0 when nothing to publish', async () => {
    repo.update.mockResolvedValue({ affected: undefined });
    expect(await publish.execute(new PublishRefereeCrewCommand('m-1'))).toBe(0);
  });

  it('remove returns true when a row was deleted', async () => {
    repo.delete.mockResolvedValue({ affected: 1 });
    expect(await remove.execute(new RemoveRefereeAssignmentCommand('a-1'))).toBe(true);
  });

  it('remove returns false when nothing was deleted', async () => {
    repo.delete.mockResolvedValue({ affected: 0 });
    expect(await remove.execute(new RemoveRefereeAssignmentCommand('x'))).toBe(false);
  });

  it('crew query lists assignments for a match ordered by role', async () => {
    repo.find.mockResolvedValue([{ id: 'a-1', role: 'MAIN' }]);
    const res = await crew.execute(new GetMatchRefereeCrewQuery('m-1'));
    expect(repo.find).toHaveBeenCalledWith(expect.objectContaining({ where: { matchId: 'm-1' } }));
    expect(res).toHaveLength(1);
  });

  it('history maps assignments to matches, most recent first, skipping missing matches', async () => {
    repo.find.mockResolvedValue([
      {
        matchId: 'm-old',
        role: 'MAIN',
        match: {
          homeTeamId: 'h',
          awayTeamId: 'a',
          kickOff: new Date('2026-01-01'),
          status: 'FINISHED',
          homeScore: 1,
          awayScore: 0,
        },
      },
      {
        matchId: 'm-new',
        role: 'VAR',
        match: {
          homeTeamId: 'h2',
          awayTeamId: 'a2',
          kickOff: new Date('2026-05-01'),
          status: 'FINISHED',
          homeScore: 2,
          awayScore: 2,
        },
      },
      { matchId: 'm-orphan', role: 'AVAR', match: null },
    ]);

    const res = await history.execute(new GetRefereeMatchHistoryQuery('ref-1'));

    expect(res).toHaveLength(2); // orphan skipped
    expect(res[0].matchId).toBe('m-new'); // most recent first
    expect(res[1].matchId).toBe('m-old');
  });
});
