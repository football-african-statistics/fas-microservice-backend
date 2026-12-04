import { Test, TestingModule } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { NotFoundException } from '@nestjs/common';
import { CreateCoachTacticalAttributeHandler } from './create-coach-tactical-attribute.handler';
import { UpdateCoachTacticalAttributeHandler } from './update-coach-tactical-attribute.handler';
import { DeleteCoachTacticalAttributeHandler } from './delete-coach-tactical-attribute.handler';
import { CreateCoachTacticalAttributeCommand } from '../create-coach-tactical-attribute.command';
import { UpdateCoachTacticalAttributeCommand } from '../update-coach-tactical-attribute.command';
import { DeleteCoachTacticalAttributeCommand } from '../delete-coach-tactical-attribute.command';
import { CoachTacticalAttributeOrmEntity } from '@infrastructure/persistence/postgres/entities/coach-tactical-attribute.orm-entity';

describe('CoachTacticalAttribute command handlers', () => {
  let create: CreateCoachTacticalAttributeHandler;
  let update: UpdateCoachTacticalAttributeHandler;
  let del: DeleteCoachTacticalAttributeHandler;
  let repo: any;

  beforeEach(async () => {
    repo = {
      create: jest.fn((d) => ({ id: 'a-1', ...d })),
      save: jest.fn((e) => Promise.resolve(e)),
      preload: jest.fn(),
      findOne: jest.fn(),
      remove: jest.fn().mockResolvedValue(undefined),
    };
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        CreateCoachTacticalAttributeHandler,
        UpdateCoachTacticalAttributeHandler,
        DeleteCoachTacticalAttributeHandler,
        { provide: getRepositoryToken(CoachTacticalAttributeOrmEntity), useValue: repo },
      ],
    }).compile();
    create = module.get(CreateCoachTacticalAttributeHandler);
    update = module.get(UpdateCoachTacticalAttributeHandler);
    del = module.get(DeleteCoachTacticalAttributeHandler);
  });

  it('create persists', async () => {
    expect(
      (await create.execute(new CreateCoachTacticalAttributeCommand({ code: 'PRESS' } as any))).id,
    ).toBe('a-1');
  });
  it('update preloads', async () => {
    repo.preload.mockResolvedValue({ id: 'a-1' });
    expect(
      await update.execute(new UpdateCoachTacticalAttributeCommand({ id: 'a-1' } as any)),
    ).toEqual({ id: 'a-1' });
  });
  it('update NotFound', async () => {
    repo.preload.mockResolvedValue(undefined);
    await expect(
      update.execute(new UpdateCoachTacticalAttributeCommand({ id: 'x' } as any)),
    ).rejects.toBeInstanceOf(NotFoundException);
  });
  it('delete true', async () => {
    repo.findOne.mockResolvedValue({ id: 'a-1' });
    expect(await del.execute(new DeleteCoachTacticalAttributeCommand('a-1'))).toBe(true);
  });
  it('delete NotFound', async () => {
    repo.findOne.mockResolvedValue(null);
    await expect(del.execute(new DeleteCoachTacticalAttributeCommand('x'))).rejects.toBeInstanceOf(
      NotFoundException,
    );
  });
});
