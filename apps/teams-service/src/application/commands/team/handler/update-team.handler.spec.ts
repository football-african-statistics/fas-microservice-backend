import { Test, TestingModule } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { NotFoundException } from '@nestjs/common';
import { UpdateTeamHandler } from './update-team.handler';
import { UpdateTeamCommand } from '../update-team.command';
import { TeamOrmEntity } from '@infrastructure/persistence/postgres/entities/team.orm-entity';

describe('UpdateTeamHandler', () => {
  let handler: UpdateTeamHandler;
  let repo: any;

  beforeEach(async () => {
    repo = {
      preload: jest.fn(),
      save: jest.fn((entity) => Promise.resolve(entity)),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        UpdateTeamHandler,
        { provide: getRepositoryToken(TeamOrmEntity), useValue: repo },
      ],
    }).compile();

    handler = module.get(UpdateTeamHandler);
  });

  it('should update a team using preload', async () => {
    const existing = { id: 'team-1', name: 'Old Name', federationId: 'fed-1' };
    repo.preload.mockResolvedValue({ ...existing, name: 'New Name' });

    const input = { id: 'team-1', name: 'New Name' };
    const result = await handler.execute(new UpdateTeamCommand(input as any));

    expect(repo.preload).toHaveBeenCalledWith(input);
    expect(repo.save).toHaveBeenCalled();
    expect(result.name).toBe('New Name');
  });

  it('should throw NotFoundException if team not found', async () => {
    repo.preload.mockResolvedValue(null);

    const input = { id: 'non-existent', name: 'X' };
    await expect(
      handler.execute(new UpdateTeamCommand(input as any)),
    ).rejects.toThrow(NotFoundException);
  });
});
