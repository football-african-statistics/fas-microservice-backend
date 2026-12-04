import { Test, TestingModule } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { NotFoundException } from '@nestjs/common';
import { CreateRefereeEvaluationHandler } from './create-referee-evaluation.handler';
import { CreateRefereeEvaluationCommand } from '../create-referee-evaluation.command';
import { RefereeEvaluationOrmEntity } from '@infrastructure/persistence/postgres/entities/referee-evaluation.orm-entity';
import { RefereeOrmEntity } from '@infrastructure/persistence/postgres/entities/referee.orm-entity';

describe('CreateRefereeEvaluationHandler', () => {
  let handler: CreateRefereeEvaluationHandler;
  let repo: any;
  let refereeRepo: any;

  beforeEach(async () => {
    repo = {
      create: jest.fn((data) => ({ id: 'rating-1', ...data })),
      // pg returns numeric as string; simulate that to test normalisation
      save: jest.fn((entity) =>
        Promise.resolve({ ...entity, overallScore: String(entity.overallScore) }),
      ),
    };
    refereeRepo = { findOne: jest.fn() };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        CreateRefereeEvaluationHandler,
        { provide: getRepositoryToken(RefereeEvaluationOrmEntity), useValue: repo },
        { provide: getRepositoryToken(RefereeOrmEntity), useValue: refereeRepo },
      ],
    }).compile();

    handler = module.get(CreateRefereeEvaluationHandler);
  });

  const baseInput = {
    refereeId: 'ref-1',
    gameControl: 8,
    ruleApplication: 6,
    positioning: 7,
    communication: 9,
  };

  it('computes overallScore as the average of the four metrics and forces CONFIDENTIAL', async () => {
    refereeRepo.findOne.mockResolvedValue({ id: 'ref-1' });

    const result = await handler.execute(new CreateRefereeEvaluationCommand(baseInput as any));

    // (8 + 6 + 7 + 9) / 4 = 7.5
    expect(repo.create).toHaveBeenCalledWith(
      expect.objectContaining({ overallScore: 7.5, dataTier: 'CONFIDENTIAL' }),
    );
    // numeric string from pg is normalised back to a number
    expect(result.overallScore).toBe(7.5);
    expect(typeof result.overallScore).toBe('number');
  });

  it('rounds overallScore to two decimals', async () => {
    refereeRepo.findOne.mockResolvedValue({ id: 'ref-1' });

    // (8 + 8 + 8 + 7) / 4 = 7.75
    await handler.execute(
      new CreateRefereeEvaluationCommand({
        refereeId: 'ref-1',
        gameControl: 8,
        ruleApplication: 8,
        positioning: 8,
        communication: 7,
      } as any),
    );

    expect(repo.create).toHaveBeenCalledWith(expect.objectContaining({ overallScore: 7.75 }));
  });

  it('throws NotFound when the referee does not exist', async () => {
    refereeRepo.findOne.mockResolvedValue(null);

    await expect(
      handler.execute(new CreateRefereeEvaluationCommand(baseInput as any)),
    ).rejects.toBeInstanceOf(NotFoundException);
    expect(repo.save).not.toHaveBeenCalled();
  });
});
