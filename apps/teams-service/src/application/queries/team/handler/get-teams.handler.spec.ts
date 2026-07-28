import { Test, TestingModule } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { GetTeamsHandler } from './get-teams.handler';
import { GetTeamsQuery } from '../get-teams.query';
import { TeamOrmEntity } from '@infrastructure/persistence/postgres/entities/team.orm-entity';

describe('GetTeamsHandler', () => {
  let handler: GetTeamsHandler;
  let repo: any;

  beforeEach(async () => {
    repo = {
      findAndCount: jest.fn(),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        GetTeamsHandler,
        { provide: getRepositoryToken(TeamOrmEntity), useValue: repo },
      ],
    }).compile();

    handler = module.get(GetTeamsHandler);
  });

  it('should return paginated teams with meta', async () => {
    const teams = [{ id: '1', name: 'Canon' }, { id: '2', name: 'Coton' }];
    repo.findAndCount.mockResolvedValue([teams, 20]);

    const query = Object.assign(new GetTeamsQuery(), { page: 2, limit: 10 });
    const result = await handler.execute(query);

    expect(repo.findAndCount).toHaveBeenCalledWith({
      skip: 10,
      take: 10,
      order: { name: 'ASC' },
    });
    expect(result.items).toEqual(teams);
    expect(result.meta.total).toBe(20);
    expect(result.meta.page).toBe(2);
  });

  it('should default to page 1 limit 10', async () => {
    repo.findAndCount.mockResolvedValue([[], 0]);

    const query = Object.assign(new GetTeamsQuery(), { page: 1, limit: 10 });
    await handler.execute(query);

    expect(repo.findAndCount).toHaveBeenCalledWith({
      skip: 0,
      take: 10,
      order: { name: 'ASC' },
    });
  });
});
