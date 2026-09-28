import { Test, TestingModule } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { NotFoundException } from '@nestjs/common';
import { CreateStageHandler } from './create-stage.handler';
import { UpdateStageHandler } from './update-stage.handler';
import { DeleteStageHandler } from './delete-stage.handler';
import { CreateStageCommand } from '../create-stage.command';
import { UpdateStageCommand } from '../update-stage.command';
import { DeleteStageCommand } from '../delete-stage.command';
import { StageOrmEntity } from '@infrastructure/persistence/postgres/entities/stage.orm-entity';

describe('Stage command handlers', () => {
  let create: CreateStageHandler;
  let update: UpdateStageHandler;
  let del: DeleteStageHandler;
  let repo: any;

  beforeEach(async () => {
    repo = {
      create: jest.fn((d) => ({ id: 'st-1', ...d })),
      save: jest.fn((e) => Promise.resolve(e)),
      preload: jest.fn(),
      findOne: jest.fn(),
      remove: jest.fn().mockResolvedValue(undefined),
    };
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        CreateStageHandler,
        UpdateStageHandler,
        DeleteStageHandler,
        { provide: getRepositoryToken(StageOrmEntity), useValue: repo },
      ],
    }).compile();
    create = module.get(CreateStageHandler);
    update = module.get(UpdateStageHandler);
    del = module.get(DeleteStageHandler);
  });

  it('create persists the input', async () => {
    const input = { competitionId: 'c-1', name: 'Knockout', stageType: 'KNOCKOUT' };
    const res = await create.execute(new CreateStageCommand(input as any));
    expect(repo.create).toHaveBeenCalledWith(input);
    expect(res.name).toBe('Knockout');
  });

  it('update preloads and saves', async () => {
    repo.preload.mockResolvedValue({ id: 'st-1', name: 'Z' });
    const res = await update.execute(new UpdateStageCommand({ id: 'st-1', name: 'Z' } as any));
    expect(res.name).toBe('Z');
  });

  it('update throws NotFound when missing', async () => {
    repo.preload.mockResolvedValue(undefined);
    await expect(update.execute(new UpdateStageCommand({ id: 'x' } as any))).rejects.toBeInstanceOf(
      NotFoundException,
    );
  });

  it('delete removes and returns true', async () => {
    repo.findOne.mockResolvedValue({ id: 'st-1' });
    expect(await del.execute(new DeleteStageCommand('st-1'))).toBe(true);
    expect(repo.remove).toHaveBeenCalled();
  });

  it('delete throws NotFound when missing', async () => {
    repo.findOne.mockResolvedValue(null);
    await expect(del.execute(new DeleteStageCommand('x'))).rejects.toBeInstanceOf(
      NotFoundException,
    );
  });
});
