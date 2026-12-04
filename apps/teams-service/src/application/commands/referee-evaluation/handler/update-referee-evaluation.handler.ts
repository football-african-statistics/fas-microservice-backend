import { CommandHandler, ICommandHandler } from '@nestjs/cqrs';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { NotFoundException } from '@nestjs/common';

import { RefereeEvaluationOrmEntity } from '@infrastructure/persistence/postgres/entities/referee-evaluation.orm-entity';
import { UpdateRefereeEvaluationCommand } from '../update-referee-evaluation.command';

/**
 * Updates a referee evaluation. When any of the four category scores changes,
 * the overallScore average is recomputed from the resulting values.
 */
@CommandHandler(UpdateRefereeEvaluationCommand)
export class UpdateRefereeEvaluationHandler implements ICommandHandler<UpdateRefereeEvaluationCommand> {
  constructor(
    @InjectRepository(RefereeEvaluationOrmEntity)
    private readonly repo: Repository<RefereeEvaluationOrmEntity>,
  ) {}

  async execute(command: UpdateRefereeEvaluationCommand) {
    const { input } = command;
    const existing = await this.repo.findOne({ where: { id: input.id } });
    if (!existing) {
      throw new NotFoundException(`Referee evaluation ${input.id} not found`);
    }

    const merged = this.repo.merge(existing, { ...input });
    // Recompute the average whenever a category score is present in the update.
    const touchesScores =
      input.gameControl != null ||
      input.ruleApplication != null ||
      input.positioning != null ||
      input.communication != null;
    if (touchesScores) {
      merged.overallScore =
        Math.round(
          ((merged.gameControl +
            merged.ruleApplication +
            merged.positioning +
            merged.communication) /
            4) *
            100,
        ) / 100;
    }

    const saved = await this.repo.save(merged);
    return { ...saved, overallScore: Number(saved.overallScore) };
  }
}
