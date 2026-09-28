import { Test, TestingModule } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { NotFoundException } from '@nestjs/common';
import { CreateCoachHistoryHandler } from './create-coach-history.handler';
import { UpdateCoachHistoryHandler } from './update-coach-history.handler';
import { DeleteCoachHistoryHandler } from './delete-coach-history.handler';
import { CreateCoachHistoryCommand } from '../create-coach-history.command';
import { UpdateCoachHistoryCommand } from '../update-coach-history.command';
import { DeleteCoachHistoryCommand } from '../delete-coach-history.command';
import { CoachHistoryOrmEntity } from '@infrastructure/persistence/postgres/entities/coach-history.orm-entity';

describe('CoachHistory command handlers', () => {
  let create: CreateCoachHistoryHandler;
  let update: UpdateCoachHistoryHandler;
  let del: DeleteCoachHistoryHandler;
  let repo: any;

  beforeEach(async () => {
    repo = {
      create: jest.fn((d) => ({ id: 'h-1', ...d })),
      save: jest.fn((e) => Promise.resolve(e)),
      preload: jest.fn(),
      findOne: jest.fn(),
      remove: jest.fn().mockResolvedValue(undefined),
    };
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        CreateCoachHistoryHandler,
        UpdateCoachHistoryHandler,
        DeleteCoachHistoryHandler,
        { provide: getRepositoryToken(CoachHistoryOrmEntity), useValue: repo },
      ],
    }).compile();
    create = module.get(CreateCoachHistoryHandler);
    update = module.get(UpdateCoachHistoryHandler);
    del = module.get(DeleteCoachHistoryHandler);
  });

  it('create persists', async () => {
    expect(
      (await create.execute(new CreateCoachHistoryCommand({ coachId: 'co-1' } as any))).id,
    ).toBe('h-1');
  });
  it('update preloads', async () => {
    repo.preload.mockResolvedValue({ id: 'h-1' });
    expect(await update.execute(new UpdateCoachHistoryCommand({ id: 'h-1' } as any))).toEqual({
      id: 'h-1',
    });
  });
  it('update NotFound', async () => {
    repo.preload.mockResolvedValue(undefined);
    await expect(
      update.execute(new UpdateCoachHistoryCommand({ id: 'x' } as any)),
    ).rejects.toBeInstanceOf(NotFoundException);
  });
  it('delete true', async () => {
    repo.findOne.mockResolvedValue({ id: 'h-1' });
    expect(await del.execute(new DeleteCoachHistoryCommand('h-1'))).toBe(true);
  });
  it('delete NotFound', async () => {
    repo.findOne.mockResolvedValue(null);
    await expect(del.execute(new DeleteCoachHistoryCommand('x'))).rejects.toBeInstanceOf(
      NotFoundException,
    );
  });
});
