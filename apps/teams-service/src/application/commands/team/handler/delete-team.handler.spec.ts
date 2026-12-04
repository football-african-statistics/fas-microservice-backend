import { Test, TestingModule } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { NotFoundException } from '@nestjs/common';
import { DeleteTeamHandler } from './delete-team.handler';
import { DeleteTeamCommand } from '../delete-team.command';
import { TeamOrmEntity } from '@infrastructure/persistence/postgres/entities/team.orm-entity';

describe('DeleteTeamHandler', () => {
  let del: DeleteTeamHandler;
  let repo: any;

  beforeEach(async () => {
    repo = { findOne: jest.fn(), remove: jest.fn().mockResolvedValue(undefined) };
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        DeleteTeamHandler,
        { provide: getRepositoryToken(TeamOrmEntity), useValue: repo },
      ],
    }).compile();
    del = module.get(DeleteTeamHandler);
  });

  it('removes and returns true', async () => {
    repo.findOne.mockResolvedValue({ id: 't-1' });
    expect(await del.execute(new DeleteTeamCommand('t-1'))).toBe(true);
    expect(repo.remove).toHaveBeenCalled();
  });

  it('throws NotFound when missing', async () => {
    repo.findOne.mockResolvedValue(null);
    await expect(del.execute(new DeleteTeamCommand('x'))).rejects.toBeInstanceOf(NotFoundException);
  });
});
