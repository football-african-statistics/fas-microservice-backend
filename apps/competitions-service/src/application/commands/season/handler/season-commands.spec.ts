import { Test, TestingModule } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { NotFoundException } from '@nestjs/common';
import { CreateSeasonHandler } from './create-season.handler';
import { UpdateSeasonHandler } from './update-season.handler';
import { DeleteSeasonHandler } from './delete-season.handler';
import { CreateSeasonCommand } from '../create-season.command';
import { UpdateSeasonCommand } from '../update-season.command';
import { DeleteSeasonCommand } from '../delete-season.command';
import { SeasonOrmEntity } from '@infrastructure/persistence/postgres/entities/season.orm-entity';

describe('Season command handlers', () => {
  let create: CreateSeasonHandler;
  let update: UpdateSeasonHandler;
  let del: DeleteSeasonHandler;
  let repo: any;

  beforeEach(async () => {
    repo = {
      create: jest.fn((d) => ({ id: 's-1', ...d })),
      save: jest.fn((e) => Promise.resolve(e)),
      preload: jest.fn(),
      findOne: jest.fn(),
      remove: jest.fn().mockResolvedValue(undefined),
    };
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        CreateSeasonHandler,
        UpdateSeasonHandler,
        DeleteSeasonHandler,
        { provide: getRepositoryToken(SeasonOrmEntity), useValue: repo },
      ],
    }).compile();
    create = module.get(CreateSeasonHandler);
    update = module.get(UpdateSeasonHandler);
    del = module.get(DeleteSeasonHandler);
  });

  it('create persists the input', async () => {
    const input = {
      code: '2026',
      name: 'Season 2026',
      startDate: '2026-01-01',
      endDate: '2026-12-31',
    };
    const res = await create.execute(new CreateSeasonCommand(input as any));
    expect(repo.create).toHaveBeenCalledWith(input);
    expect(repo.save).toHaveBeenCalled();
    expect(res.name).toBe('Season 2026');
  });

  it('update preloads and saves', async () => {
    repo.preload.mockResolvedValue({ id: 's-1', name: 'X' });
    const res = await update.execute(new UpdateSeasonCommand({ id: 's-1', name: 'X' } as any));
    expect(repo.preload).toHaveBeenCalledWith({ id: 's-1', name: 'X' });
    expect(res.name).toBe('X');
  });

  it('update throws NotFound when the season does not exist', async () => {
    repo.preload.mockResolvedValue(undefined);
    await expect(
      update.execute(new UpdateSeasonCommand({ id: 'missing' } as any)),
    ).rejects.toBeInstanceOf(NotFoundException);
  });

  it('delete removes and returns true', async () => {
    repo.findOne.mockResolvedValue({ id: 's-1' });
    const res = await del.execute(new DeleteSeasonCommand('s-1'));
    expect(repo.remove).toHaveBeenCalled();
    expect(res).toBe(true);
  });

  it('delete throws NotFound when missing', async () => {
    repo.findOne.mockResolvedValue(null);
    await expect(del.execute(new DeleteSeasonCommand('missing'))).rejects.toBeInstanceOf(
      NotFoundException,
    );
  });
});
