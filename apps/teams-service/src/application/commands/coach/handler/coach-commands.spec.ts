import { Test, TestingModule } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { NotFoundException } from '@nestjs/common';
import { CreateCoachHandler } from './create-coach.handler';
import { UpdateCoachHandler } from './update-coach.handler';
import { DeleteCoachHandler } from './delete-coach.handler';
import { CreateCoachCommand } from '../create-coach.command';
import { UpdateCoachCommand } from '../update-coach.command';
import { DeleteCoachCommand } from '../delete-coach.command';
import { CoachOrmEntity } from '@infrastructure/persistence/postgres/entities/coach.orm-entity';

describe('Coach command handlers', () => {
  let create: CreateCoachHandler;
  let update: UpdateCoachHandler;
  let del: DeleteCoachHandler;
  let repo: any;

  beforeEach(async () => {
    repo = {
      create: jest.fn((d) => ({ id: 'co-1', ...d })),
      save: jest.fn((e) => Promise.resolve(e)),
      preload: jest.fn(),
      findOne: jest.fn(),
      remove: jest.fn().mockResolvedValue(undefined),
    };
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        CreateCoachHandler,
        UpdateCoachHandler,
        DeleteCoachHandler,
        { provide: getRepositoryToken(CoachOrmEntity), useValue: repo },
      ],
    }).compile();
    create = module.get(CreateCoachHandler);
    update = module.get(UpdateCoachHandler);
    del = module.get(DeleteCoachHandler);
  });

  it('create persists', async () => {
    const res = await create.execute(
      new CreateCoachCommand({ firstName: 'A', lastName: 'B' } as any),
    );
    expect(repo.create).toHaveBeenCalled();
    expect(res.id).toBe('co-1');
  });
  it('update preloads', async () => {
    repo.preload.mockResolvedValue({ id: 'co-1' });
    expect(await update.execute(new UpdateCoachCommand({ id: 'co-1' } as any))).toEqual({
      id: 'co-1',
    });
  });
  it('update NotFound', async () => {
    repo.preload.mockResolvedValue(undefined);
    await expect(update.execute(new UpdateCoachCommand({ id: 'x' } as any))).rejects.toBeInstanceOf(
      NotFoundException,
    );
  });
  it('delete true', async () => {
    repo.findOne.mockResolvedValue({ id: 'co-1' });
    expect(await del.execute(new DeleteCoachCommand('co-1'))).toBe(true);
  });
  it('delete NotFound', async () => {
    repo.findOne.mockResolvedValue(null);
    await expect(del.execute(new DeleteCoachCommand('x'))).rejects.toBeInstanceOf(
      NotFoundException,
    );
  });
});
