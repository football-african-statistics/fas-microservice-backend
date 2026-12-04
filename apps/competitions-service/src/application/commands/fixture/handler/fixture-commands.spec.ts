import { Test, TestingModule } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { NotFoundException } from '@nestjs/common';
import { CreateFixtureHandler } from './create-fixture.handler';
import { UpdateFixtureHandler } from './update-fixture.handler';
import { DeleteFixtureHandler } from './delete-fixture.handler';
import { CreateFixtureCommand } from '../create-fixture.command';
import { UpdateFixtureCommand } from '../update-fixture.command';
import { DeleteFixtureCommand } from '../delete-fixture.command';
import { FixtureOrmEntity } from '@infrastructure/persistence/postgres/entities/fixture.orm-entity';

describe('Fixture command handlers', () => {
  let create: CreateFixtureHandler;
  let update: UpdateFixtureHandler;
  let del: DeleteFixtureHandler;
  let repo: any;

  beforeEach(async () => {
    repo = {
      create: jest.fn((d) => ({ id: 'f-1', ...d })),
      save: jest.fn((e) => Promise.resolve(e)),
      preload: jest.fn(),
      findOne: jest.fn(),
      remove: jest.fn().mockResolvedValue(undefined),
    };
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        CreateFixtureHandler,
        UpdateFixtureHandler,
        DeleteFixtureHandler,
        { provide: getRepositoryToken(FixtureOrmEntity), useValue: repo },
      ],
    }).compile();
    create = module.get(CreateFixtureHandler);
    update = module.get(UpdateFixtureHandler);
    del = module.get(DeleteFixtureHandler);
  });

  it('create persists the input', async () => {
    const res = await create.execute(
      new CreateFixtureCommand({ stageId: 'st-1', matchdayNumber: 1 } as any),
    );
    expect(repo.create).toHaveBeenCalledWith({ stageId: 'st-1', matchdayNumber: 1 });
    expect(res.id).toBe('f-1');
  });

  it('update preloads and saves', async () => {
    repo.preload.mockResolvedValue({ id: 'f-1', label: 'MD1' });
    const res = await update.execute(new UpdateFixtureCommand({ id: 'f-1', label: 'MD1' } as any));
    expect(res.label).toBe('MD1');
  });

  it('update throws NotFound when missing', async () => {
    repo.preload.mockResolvedValue(undefined);
    await expect(
      update.execute(new UpdateFixtureCommand({ id: 'x' } as any)),
    ).rejects.toBeInstanceOf(NotFoundException);
  });

  it('delete removes and returns true', async () => {
    repo.findOne.mockResolvedValue({ id: 'f-1' });
    expect(await del.execute(new DeleteFixtureCommand('f-1'))).toBe(true);
  });

  it('delete throws NotFound when missing', async () => {
    repo.findOne.mockResolvedValue(null);
    await expect(del.execute(new DeleteFixtureCommand('x'))).rejects.toBeInstanceOf(
      NotFoundException,
    );
  });
});
