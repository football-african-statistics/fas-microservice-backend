import { Test, TestingModule } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { NotFoundException } from '@nestjs/common';
import { CreateCoachAttributeScoreHandler } from './create-coach-attribute-score.handler';
import { UpdateCoachAttributeScoreHandler } from './update-coach-attribute-score.handler';
import { DeleteCoachAttributeScoreHandler } from './delete-coach-attribute-score.handler';
import { CreateCoachAttributeScoreCommand } from '../create-coach-attribute-score.command';
import { UpdateCoachAttributeScoreCommand } from '../update-coach-attribute-score.command';
import { DeleteCoachAttributeScoreCommand } from '../delete-coach-attribute-score.command';
import { CoachAttributeScoreOrmEntity } from '@infrastructure/persistence/postgres/entities/coach-attribute-score.orm-entity';

describe('CoachAttributeScore command handlers', () => {
  let create: CreateCoachAttributeScoreHandler;
  let update: UpdateCoachAttributeScoreHandler;
  let del: DeleteCoachAttributeScoreHandler;
  let repo: any;

  beforeEach(async () => {
    repo = {
      create: jest.fn((d) => ({ id: 'sc-1', ...d })),
      save: jest.fn((e) => Promise.resolve(e)),
      preload: jest.fn(),
      findOne: jest.fn(),
      remove: jest.fn().mockResolvedValue(undefined),
    };
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        CreateCoachAttributeScoreHandler,
        UpdateCoachAttributeScoreHandler,
        DeleteCoachAttributeScoreHandler,
        { provide: getRepositoryToken(CoachAttributeScoreOrmEntity), useValue: repo },
      ],
    }).compile();
    create = module.get(CreateCoachAttributeScoreHandler);
    update = module.get(UpdateCoachAttributeScoreHandler);
    del = module.get(DeleteCoachAttributeScoreHandler);
  });

  it('create persists', async () => {
    expect(
      (
        await create.execute(
          new CreateCoachAttributeScoreCommand({ coachId: 'co-1', attributeId: 'a-1' } as any),
        )
      ).id,
    ).toBe('sc-1');
  });
  it('update preloads', async () => {
    repo.preload.mockResolvedValue({ id: 'sc-1' });
    expect(
      await update.execute(new UpdateCoachAttributeScoreCommand({ id: 'sc-1' } as any)),
    ).toEqual({ id: 'sc-1' });
  });
  it('update NotFound', async () => {
    repo.preload.mockResolvedValue(undefined);
    await expect(
      update.execute(new UpdateCoachAttributeScoreCommand({ id: 'x' } as any)),
    ).rejects.toBeInstanceOf(NotFoundException);
  });
  it('delete true', async () => {
    repo.findOne.mockResolvedValue({ id: 'sc-1' });
    expect(await del.execute(new DeleteCoachAttributeScoreCommand('sc-1'))).toBe(true);
  });
  it('delete NotFound', async () => {
    repo.findOne.mockResolvedValue(null);
    await expect(del.execute(new DeleteCoachAttributeScoreCommand('x'))).rejects.toBeInstanceOf(
      NotFoundException,
    );
  });
});
