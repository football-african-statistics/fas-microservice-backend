import { CommandHandler, ICommandHandler } from '@nestjs/cqrs';
import { BadRequestException } from '@nestjs/common';
import { GenerateHybridKnockoutCommand } from '../generate-hybrid-knockout.command';
import { HybridService } from '@application/services/hybrid.service';

export interface HybridKnockoutResult {
  competitionId: string;
  knockoutStageId: string;
}

@CommandHandler(GenerateHybridKnockoutCommand)
export class GenerateHybridKnockoutHandler implements ICommandHandler<GenerateHybridKnockoutCommand> {
  constructor(private readonly hybrid: HybridService) {}

  async execute(command: GenerateHybridKnockoutCommand): Promise<HybridKnockoutResult> {
    const stage = await this.hybrid.generateKnockout(command.competitionId);
    if (!stage) {
      throw new BadRequestException(
        'Not enough qualifiers yet — finish the group stage before generating the knockout',
      );
    }
    return { competitionId: command.competitionId, knockoutStageId: stage.id };
  }
}
