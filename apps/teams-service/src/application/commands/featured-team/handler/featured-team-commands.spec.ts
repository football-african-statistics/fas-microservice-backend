import { Test, TestingModule } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { NotFoundException } from '@nestjs/common';
import { CreateFeaturedTeamHandler } from './create-featured-team.handler';
import { UpdateFeaturedTeamHandler } from './update-featured-team.handler';
import { DeleteFeaturedTeamHandler } from './delete-featured-team.handler';
import { CreateFeaturedTeamCommand } from '../create-featured-team.command';
import { UpdateFeaturedTeamCommand } from '../update-featured-team.command';
import { DeleteFeaturedTeamCommand } from '../delete-featured-team.command';
import { FeaturedTeamOrmEntity } from '@infrastructure/persistence/postgres/entities/featured-team.orm-entity';

describe('FeaturedTeam command handlers', () => {
  let create: CreateFeaturedTeamHandler;
  let update: UpdateFeaturedTeamHandler;
  let del: DeleteFeaturedTeamHandler;
  let repo: any;

  beforeEach(async () => {
    repo = {
      create: jest.fn((d) => ({ id: 'ft-1', ...d })),
      save: jest.fn((e) => Promise.resolve(e)),
      preload: jest.fn(),
      findOne: jest.fn(),
      remove: jest.fn().mockResolvedValue(undefined),
    };
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        CreateFeaturedTeamHandler,
        UpdateFeaturedTeamHandler,
        DeleteFeaturedTeamHandler,
        { provide: getRepositoryToken(FeaturedTeamOrmEntity), useValue: repo },
      ],
    }).compile();
    create = module.get(CreateFeaturedTeamHandler);
    update = module.get(UpdateFeaturedTeamHandler);
    del = module.get(DeleteFeaturedTeamHandler);
  });

  it('create persists', async () => {
    expect((await create.execute(new CreateFeaturedTeamCommand({ teamId: 't-1' } as any))).id).toBe(
      'ft-1',
    );
  });
  it('update preloads', async () => {
    repo.preload.mockResolvedValue({ id: 'ft-1' });
    expect(await update.execute(new UpdateFeaturedTeamCommand({ id: 'ft-1' } as any))).toEqual({
      id: 'ft-1',
    });
  });
  it('update NotFound', async () => {
    repo.preload.mockResolvedValue(undefined);
    await expect(
      update.execute(new UpdateFeaturedTeamCommand({ id: 'x' } as any)),
    ).rejects.toBeInstanceOf(NotFoundException);
  });
  it('delete true', async () => {
    repo.findOne.mockResolvedValue({ id: 'ft-1' });
    expect(await del.execute(new DeleteFeaturedTeamCommand('ft-1'))).toBe(true);
  });
  it('delete NotFound', async () => {
    repo.findOne.mockResolvedValue(null);
    await expect(del.execute(new DeleteFeaturedTeamCommand('x'))).rejects.toBeInstanceOf(
      NotFoundException,
    );
  });
});
