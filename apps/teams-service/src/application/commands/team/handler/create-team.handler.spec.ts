import { Test, TestingModule } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { CreateTeamHandler } from './create-team.handler';
import { CreateTeamCommand } from '../create-team.command';
import { TeamOrmEntity } from '@infrastructure/persistence/postgres/entities/team.orm-entity';

describe('CreateTeamHandler', () => {
  let handler: CreateTeamHandler;
  let repo: any;

  beforeEach(async () => {
    repo = {
      create: jest.fn((data) => ({ id: 'team-1', ...data })),
      save: jest.fn((entity) => Promise.resolve(entity)),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        CreateTeamHandler,
        { provide: getRepositoryToken(TeamOrmEntity), useValue: repo },
      ],
    }).compile();

    handler = module.get(CreateTeamHandler);
  });

  it('should create a team with the input data', async () => {
    const input = { name: 'Canon Yaoundé', federationId: 'fed-1' };
    const result = await handler.execute(new CreateTeamCommand(input as any));

    expect(repo.create).toHaveBeenCalledWith(input);
    expect(repo.save).toHaveBeenCalled();
    expect(result.name).toBe('Canon Yaoundé');
  });

  it('should pass optional fields', async () => {
    const input = { name: 'Coton Sport', federationId: 'fed-1', logoUrl: 'https://logo.png', isNationalTeam: false, teamGender: 'MASCULINE' };
    await handler.execute(new CreateTeamCommand(input as any));

    expect(repo.create).toHaveBeenCalledWith(expect.objectContaining({ logoUrl: 'https://logo.png' }));
  });
});
