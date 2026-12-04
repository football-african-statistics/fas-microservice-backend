import { Test, TestingModule } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { NotFoundException } from '@nestjs/common';
import { CreateRefereeHandler } from './create-referee.handler';
import { UpdateRefereeHandler } from './update-referee.handler';
import { DeleteRefereeHandler } from './delete-referee.handler';
import { CreateRefereeCommand } from '../create-referee.command';
import { UpdateRefereeCommand } from '../update-referee.command';
import { DeleteRefereeCommand } from '../delete-referee.command';
import { RefereeOrmEntity } from '@infrastructure/persistence/postgres/entities/referee.orm-entity';

describe('Referee command handlers', () => {
  let create: CreateRefereeHandler;
  let update: UpdateRefereeHandler;
  let del: DeleteRefereeHandler;
  let repo: any;

  beforeEach(async () => {
    repo = {
      create: jest.fn((d) => ({ id: 'r-1', ...d })),
      save: jest.fn((e) => Promise.resolve(e)),
      preload: jest.fn(),
      findOne: jest.fn(),
      remove: jest.fn().mockResolvedValue(undefined),
    };
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        CreateRefereeHandler,
        UpdateRefereeHandler,
        DeleteRefereeHandler,
        { provide: getRepositoryToken(RefereeOrmEntity), useValue: repo },
      ],
    }).compile();
    create = module.get(CreateRefereeHandler);
    update = module.get(UpdateRefereeHandler);
    del = module.get(DeleteRefereeHandler);
  });

  it('create persists', async () => {
    expect(
      (await create.execute(new CreateRefereeCommand({ firstName: 'A', lastName: 'B' } as any))).id,
    ).toBe('r-1');
  });
  it('update preloads', async () => {
    repo.preload.mockResolvedValue({ id: 'r-1' });
    expect(await update.execute(new UpdateRefereeCommand({ id: 'r-1' } as any))).toEqual({
      id: 'r-1',
    });
  });
  it('update NotFound', async () => {
    repo.preload.mockResolvedValue(undefined);
    await expect(
      update.execute(new UpdateRefereeCommand({ id: 'x' } as any)),
    ).rejects.toBeInstanceOf(NotFoundException);
  });
  it('delete true', async () => {
    repo.findOne.mockResolvedValue({ id: 'r-1' });
    expect(await del.execute(new DeleteRefereeCommand('r-1'))).toBe(true);
  });
  it('delete NotFound', async () => {
    repo.findOne.mockResolvedValue(null);
    await expect(del.execute(new DeleteRefereeCommand('x'))).rejects.toBeInstanceOf(
      NotFoundException,
    );
  });
});
