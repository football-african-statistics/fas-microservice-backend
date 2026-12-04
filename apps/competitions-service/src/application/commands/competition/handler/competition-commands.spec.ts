import { Test, TestingModule } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { NotFoundException } from '@nestjs/common';
import { CreateCompetitionHandler } from './create-competition.handler';
import { UpdateCompetitionHandler } from './update-competition.handler';
import { DeleteCompetitionHandler } from './delete-competition.handler';
import { CreateCompetitionCommand } from '../create-competition.command';
import { UpdateCompetitionCommand } from '../update-competition.command';
import { DeleteCompetitionCommand } from '../delete-competition.command';
import { CompetitionOrmEntity } from '@infrastructure/persistence/postgres/entities/competition.orm-entity';

describe('Competition command handlers', () => {
  let create: CreateCompetitionHandler;
  let update: UpdateCompetitionHandler;
  let del: DeleteCompetitionHandler;
  let repo: any;

  beforeEach(async () => {
    repo = {
      create: jest.fn((d) => ({ id: 'c-1', ...d })),
      save: jest.fn((e) => Promise.resolve(e)),
      preload: jest.fn(),
      findOne: jest.fn(),
      remove: jest.fn().mockResolvedValue(undefined),
    };
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        CreateCompetitionHandler,
        UpdateCompetitionHandler,
        DeleteCompetitionHandler,
        { provide: getRepositoryToken(CompetitionOrmEntity), useValue: repo },
      ],
    }).compile();
    create = module.get(CreateCompetitionHandler);
    update = module.get(UpdateCompetitionHandler);
    del = module.get(DeleteCompetitionHandler);
  });

  it('create persists the input', async () => {
    const input = { seasonId: 's-1', name: 'Liga', code: 'LIGA', competitionType: 'LEAGUE' };
    const res = await create.execute(new CreateCompetitionCommand(input as any));
    expect(repo.create).toHaveBeenCalledWith(input);
    expect(res.name).toBe('Liga');
  });

  it('update preloads and saves', async () => {
    repo.preload.mockResolvedValue({ id: 'c-1', name: 'Y' });
    const res = await update.execute(new UpdateCompetitionCommand({ id: 'c-1', name: 'Y' } as any));
    expect(res.name).toBe('Y');
  });

  it('update throws NotFound when missing', async () => {
    repo.preload.mockResolvedValue(undefined);
    await expect(
      update.execute(new UpdateCompetitionCommand({ id: 'x' } as any)),
    ).rejects.toBeInstanceOf(NotFoundException);
  });

  it('delete removes and returns true', async () => {
    repo.findOne.mockResolvedValue({ id: 'c-1' });
    expect(await del.execute(new DeleteCompetitionCommand('c-1'))).toBe(true);
    expect(repo.remove).toHaveBeenCalled();
  });

  it('delete throws NotFound when missing', async () => {
    repo.findOne.mockResolvedValue(null);
    await expect(del.execute(new DeleteCompetitionCommand('x'))).rejects.toBeInstanceOf(
      NotFoundException,
    );
  });
});
