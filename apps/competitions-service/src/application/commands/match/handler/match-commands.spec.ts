import { Test, TestingModule } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { NotFoundException } from '@nestjs/common';
import { CreateMatchHandler } from './create-match.handler';
import { DeleteMatchHandler } from './delete-match.handler';
import { CreateMatchCommand } from '../create-match.command';
import { DeleteMatchCommand } from '../delete-match.command';
import { MatchOrmEntity } from '@infrastructure/persistence/postgres/entities/match.orm-entity';

describe('Match command handlers (create/delete)', () => {
  let create: CreateMatchHandler;
  let del: DeleteMatchHandler;
  let repo: any;

  beforeEach(async () => {
    repo = {
      create: jest.fn((d) => ({ id: 'm-1', ...d })),
      save: jest.fn((e) => Promise.resolve(e)),
      findOne: jest.fn(),
      remove: jest.fn().mockResolvedValue(undefined),
    };
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        CreateMatchHandler,
        DeleteMatchHandler,
        { provide: getRepositoryToken(MatchOrmEntity), useValue: repo },
      ],
    }).compile();
    create = module.get(CreateMatchHandler);
    del = module.get(DeleteMatchHandler);
  });

  it('create persists the input', async () => {
    const res = await create.execute(
      new CreateMatchCommand({ fixtureId: 'f-1', homeTeamId: 'h', awayTeamId: 'a' } as any),
    );
    expect(repo.create).toHaveBeenCalledWith({
      fixtureId: 'f-1',
      homeTeamId: 'h',
      awayTeamId: 'a',
    });
    expect(res.id).toBe('m-1');
  });

  it('delete removes and returns true', async () => {
    repo.findOne.mockResolvedValue({ id: 'm-1' });
    expect(await del.execute(new DeleteMatchCommand('m-1'))).toBe(true);
    expect(repo.remove).toHaveBeenCalled();
  });

  it('delete throws NotFound when missing', async () => {
    repo.findOne.mockResolvedValue(null);
    await expect(del.execute(new DeleteMatchCommand('x'))).rejects.toBeInstanceOf(
      NotFoundException,
    );
  });
});
