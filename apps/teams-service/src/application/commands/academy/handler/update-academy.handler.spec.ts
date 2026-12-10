import { Test, TestingModule } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { QueryBus } from '@nestjs/cqrs';
import { NotFoundException } from '@nestjs/common';
import { UpdateAcademyHandler } from './update-academy.handler';
import { UpdateAcademyCommand } from '../update-academy.command';
import { AcademyOrmEntity } from '@infrastructure/persistence/postgres/entities/academy.orm-entity';

describe('UpdateAcademyHandler', () => {
  let handler: UpdateAcademyHandler;
  const repo = { findOne: jest.fn(), save: jest.fn(async (v) => v) };
  const queryBus = { execute: jest.fn(async () => ({ id: 'academy-1' })) };

  beforeEach(async () => {
    jest.clearAllMocks();
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        UpdateAcademyHandler,
        { provide: getRepositoryToken(AcademyOrmEntity), useValue: repo },
        { provide: QueryBus, useValue: queryBus },
      ],
    }).compile();
    handler = module.get(UpdateAcademyHandler);
  });

  it('throws when the academy does not exist', async () => {
    repo.findOne.mockResolvedValue(null);

    await expect(
      handler.execute(new UpdateAcademyCommand({ id: 'missing', name: 'X' } as any)),
    ).rejects.toBeInstanceOf(NotFoundException);
  });

  it('normalizes fields and returns the refreshed academy', async () => {
    repo.findOne.mockResolvedValue({ id: 'academy-1', name: 'Old' });

    const result = await handler.execute(
      new UpdateAcademyCommand({
        id: 'academy-1',
        countryCode: 'gh',
        gender: 'male',
        ageGroups: [15, 13, 15],
      } as any),
    );

    expect(repo.save).toHaveBeenCalledWith(
      expect.objectContaining({ countryCode: 'GH', gender: 'MALE', ageGroups: [13, 15] }),
    );
    expect(queryBus.execute).toHaveBeenCalled();
    expect(result).toEqual({ id: 'academy-1' });
  });
});
