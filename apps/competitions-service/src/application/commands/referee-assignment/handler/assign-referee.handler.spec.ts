import { Test, TestingModule } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { BadRequestException, NotFoundException } from '@nestjs/common';
import { AssignRefereeHandler } from './assign-referee.handler';
import { AssignRefereeCommand } from '../assign-referee.command';
import { MatchRefereeAssignmentOrmEntity } from '@infrastructure/persistence/postgres/entities/match-referee-assignment.orm-entity';
import { MatchOrmEntity } from '@infrastructure/persistence/postgres/entities/match.orm-entity';

describe('AssignRefereeHandler', () => {
  let handler: AssignRefereeHandler;
  let repo: any;
  let matchRepo: any;

  const KICKOFF = new Date('2026-08-20T18:00:00Z');

  beforeEach(async () => {
    repo = {
      findOne: jest.fn().mockResolvedValue(null),
      find: jest.fn().mockResolvedValue([]),
      create: jest.fn((data) => ({ id: 'assign-1', ...data })),
      merge: jest.fn((existing, input) => Object.assign(existing, input)),
      save: jest.fn((e) => Promise.resolve(e)),
    };
    matchRepo = { findOne: jest.fn() };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        AssignRefereeHandler,
        { provide: getRepositoryToken(MatchRefereeAssignmentOrmEntity), useValue: repo },
        { provide: getRepositoryToken(MatchOrmEntity), useValue: matchRepo },
      ],
    }).compile();

    handler = module.get(AssignRefereeHandler);
  });

  const match = {
    id: 'm-1',
    homeTeamId: 'home-team',
    awayTeamId: 'away-team',
    kickOff: KICKOFF,
  };
  const input = { matchId: 'm-1', refereeId: 'ref-1', role: 'MAIN' };

  it('throws NotFound when the match does not exist', async () => {
    matchRepo.findOne.mockResolvedValue(null);
    await expect(handler.execute(new AssignRefereeCommand(input as any))).rejects.toBeInstanceOf(
      NotFoundException,
    );
  });

  it('rejects a referee tied to one of the competing teams (conflict of interest)', async () => {
    matchRepo.findOne.mockResolvedValue(match);
    const conflicted = { matchId: 'm-1', refereeId: 'home-team', role: 'MAIN' };

    await expect(
      handler.execute(new AssignRefereeCommand(conflicted as any)),
    ).rejects.toBeInstanceOf(BadRequestException);
    expect(repo.save).not.toHaveBeenCalled();
  });

  it('rejects a double-booking within the 6h window', async () => {
    matchRepo.findOne.mockResolvedValue(match);
    // another assignment for the same referee, kickoff 2h later
    repo.find.mockResolvedValue([
      { matchId: 'm-2', match: { kickOff: new Date(KICKOFF.getTime() + 2 * 60 * 60 * 1000) } },
    ]);

    await expect(handler.execute(new AssignRefereeCommand(input as any))).rejects.toBeInstanceOf(
      BadRequestException,
    );
    expect(repo.save).not.toHaveBeenCalled();
  });

  it('allows a referee already assigned to a match far outside the window', async () => {
    matchRepo.findOne.mockResolvedValue(match);
    // another assignment 10h away -> no clash
    repo.find.mockResolvedValue([
      { matchId: 'm-2', match: { kickOff: new Date(KICKOFF.getTime() + 10 * 60 * 60 * 1000) } },
    ]);

    const result = await handler.execute(new AssignRefereeCommand(input as any));

    expect(repo.create).toHaveBeenCalledWith(
      expect.objectContaining({ matchId: 'm-1', role: 'MAIN', status: 'RESTRICTED' }),
    );
    expect(repo.save).toHaveBeenCalled();
    expect(result.refereeId).toBe('ref-1');
  });

  it('creates the assignment as RESTRICTED on the happy path', async () => {
    matchRepo.findOne.mockResolvedValue(match);

    await handler.execute(new AssignRefereeCommand(input as any));

    expect(repo.create).toHaveBeenCalledWith(expect.objectContaining({ status: 'RESTRICTED' }));
  });

  it('replaces the referee when the role slot already exists (idempotent per match+role)', async () => {
    matchRepo.findOne.mockResolvedValue(match);
    const existing = { id: 'assign-1', matchId: 'm-1', role: 'MAIN', refereeId: 'old-ref' };
    repo.findOne.mockResolvedValue(existing);

    await handler.execute(new AssignRefereeCommand(input as any));

    expect(repo.merge).toHaveBeenCalledWith(
      existing,
      expect.objectContaining({ refereeId: 'ref-1' }),
    );
    expect(repo.create).not.toHaveBeenCalled();
  });
});
