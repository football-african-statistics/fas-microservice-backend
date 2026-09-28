import { Test, TestingModule } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { CreateMatchEventHandler } from './create-match-event.handler';
import { CreateMatchEventCommand } from '../create-match-event.command';
import { MatchEventOrmEntity } from '@infrastructure/persistence/postgres/entities/match-event.orm-entity';

describe('CreateMatchEventHandler', () => {
  let handler: CreateMatchEventHandler;
  let repo: any;

  beforeEach(async () => {
    repo = {
      create: jest.fn((d) => ({ id: 'e-1', ...d })),
      save: jest.fn((e) => Promise.resolve(e)),
    };
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        CreateMatchEventHandler,
        { provide: getRepositoryToken(MatchEventOrmEntity), useValue: repo },
      ],
    }).compile();
    handler = module.get(CreateMatchEventHandler);
  });

  it('persists a match event', async () => {
    const input = { matchId: 'm-1', eventType: 'GOAL', minute: 55, playerId: 'p-1', teamId: 't-1' };
    const res = await handler.execute(new CreateMatchEventCommand(input as any));
    expect(repo.create).toHaveBeenCalledWith(input);
    expect(repo.save).toHaveBeenCalled();
    expect(res.eventType).toBe('GOAL');
  });
});
