import { CommandHandler, ICommandHandler } from '@nestjs/cqrs';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { NotFoundException } from '@nestjs/common';

import { RefereeEvaluationOrmEntity } from '@infrastructure/persistence/postgres/entities/referee-evaluation.orm-entity';
import { RefereeOrmEntity } from '@infrastructure/persistence/postgres/entities/referee.orm-entity';
import { CreateRefereeEvaluationCommand } from '../create-referee-evaluation.command';

/**
 * Creates a post-match referee evaluation. overallScore is the average of the
 * four category scores. Evaluations are always CONFIDENTIAL.
 */
@CommandHandler(CreateRefereeEvaluationCommand)
export class CreateRefereeEvaluationHandler implements ICommandHandler<CreateRefereeEvaluationCommand> {
  constructor(
    @InjectRepository(RefereeEvaluationOrmEntity)
    private readonly repo: Repository<RefereeEvaluationOrmEntity>,
    @InjectRepository(RefereeOrmEntity)
    private readonly refereeRepo: Repository<RefereeOrmEntity>,
  ) {}

  async execute(command: CreateRefereeEvaluationCommand) {
    const { input } = command;

    const referee = await this.refereeRepo.findOne({ where: { id: input.refereeId } });
    if (!referee) {
      throw new NotFoundException(`Referee ${input.refereeId} not found`);
    }

    const overallScore =
      (input.gameControl + input.ruleApplication + input.positioning + input.communication) / 4;

    const entity = this.repo.create({
      ...input,
      overallScore: Math.round(overallScore * 100) / 100,
      dataTier: 'CONFIDENTIAL',
    });

    const saved = await this.repo.save(entity);
    // numeric columns come back as strings from pg; normalise for GraphQL Float.
    return { ...saved, overallScore: Number(saved.overallScore) };
  }
}
