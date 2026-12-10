import { Test, TestingModule } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { CreateAcademyHandler } from './create-academy.handler';
import { CreateAcademyCommand } from '../create-academy.command';
import { AcademyOrmEntity } from '@infrastructure/persistence/postgres/entities/academy.orm-entity';

describe('CreateAcademyHandler', () => {
  let handler: CreateAcademyHandler;
  const repo = {
    create: jest.fn((value) => value),
    save: jest.fn(async (value) => ({ ...value, id: 'academy-1' })),
  };

  beforeEach(async () => {
    jest.clearAllMocks();
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        CreateAcademyHandler,
        { provide: getRepositoryToken(AcademyOrmEntity), useValue: repo },
      ],
    }).compile();
    handler = module.get(CreateAcademyHandler);
  });

  it('normalizes country/gender and deduplicates age groups', async () => {
    const result = await handler.execute(
      new CreateAcademyCommand({
        name: 'Future Stars Academy',
        countryCode: 'gh',
        gender: 'mixed',
        ageGroups: [17, 13, 17, 15],
      } as any),
    );

    expect(repo.create).toHaveBeenCalledWith(
      expect.objectContaining({
        countryCode: 'GH',
        gender: 'MIXED',
        ageGroups: [13, 15, 17],
      }),
    );
    expect(result.id).toBe('academy-1');
  });

  it('defaults gender to UNKNOWN', async () => {
    await handler.execute(new CreateAcademyCommand({ name: 'Academy', countryCode: 'CM' } as any));

    expect(repo.create).toHaveBeenCalledWith(expect.objectContaining({ gender: 'UNKNOWN' }));
  });
});
