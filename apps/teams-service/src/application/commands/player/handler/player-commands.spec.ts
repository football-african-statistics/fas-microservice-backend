import { Test, TestingModule } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { NotFoundException } from '@nestjs/common';
import { CreatePlayerHandler } from './create-player.handler';
import { UpdatePlayerHandler } from './update-player.handler';
import { DeletePlayerHandler } from './delete-player.handler';
import { CreatePlayerCommand } from '../create-player.command';
import { UpdatePlayerCommand } from '../update-player.command';
import { DeletePlayerCommand } from '../delete-player.command';
import { PlayerOrmEntity } from '@infrastructure/persistence/postgres/entities/player.orm-entity';

describe('Player command handlers', () => {
  let create: CreatePlayerHandler;
  let update: UpdatePlayerHandler;
  let del: DeletePlayerHandler;
  let repo: any;

  beforeEach(async () => {
    repo = {
      create: jest.fn((d) => ({ id: 'p-1', ...d })),
      save: jest.fn((e) => Promise.resolve(e)),
      preload: jest.fn(),
      findOne: jest.fn(),
      remove: jest.fn().mockResolvedValue(undefined),
    };
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        CreatePlayerHandler,
        UpdatePlayerHandler,
        DeletePlayerHandler,
        { provide: getRepositoryToken(PlayerOrmEntity), useValue: repo },
      ],
    }).compile();
    create = module.get(CreatePlayerHandler);
    update = module.get(UpdatePlayerHandler);
    del = module.get(DeletePlayerHandler);
  });

  it('create persists the input including marketValue and isCaptain', async () => {
    const input = { firstName: 'Sadio', lastName: 'Mané', marketValue: 20000000, isCaptain: true };
    const res = await create.execute(new CreatePlayerCommand(input as any));
    expect(repo.create).toHaveBeenCalledWith(input);
    expect(res.marketValue).toBe(20000000);
    expect(res.isCaptain).toBe(true);
  });

  it('create persists email and phone', async () => {
    const input = {
      firstName: 'Sadio',
      lastName: 'Mané',
      email: 'sadio@example.com',
      phone: '+237612345678',
    };
    const res = await create.execute(new CreatePlayerCommand(input as any));
    expect(repo.create).toHaveBeenCalledWith(input);
    expect(res.email).toBe('sadio@example.com');
    expect(res.phone).toBe('+237612345678');
  });

  it('update preloads and saves', async () => {
    repo.preload.mockResolvedValue({ id: 'p-1', firstName: 'X' });
    const res = await update.execute(new UpdatePlayerCommand({ id: 'p-1', firstName: 'X' } as any));
    expect(res.firstName).toBe('X');
  });

  it('update throws NotFound when missing', async () => {
    repo.preload.mockResolvedValue(undefined);
    await expect(
      update.execute(new UpdatePlayerCommand({ id: 'x' } as any)),
    ).rejects.toBeInstanceOf(NotFoundException);
  });

  it('delete removes and returns true', async () => {
    repo.findOne.mockResolvedValue({ id: 'p-1' });
    expect(await del.execute(new DeletePlayerCommand('p-1'))).toBe(true);
  });

  it('delete throws NotFound when missing', async () => {
    repo.findOne.mockResolvedValue(null);
    await expect(del.execute(new DeletePlayerCommand('x'))).rejects.toBeInstanceOf(
      NotFoundException,
    );
  });
});
