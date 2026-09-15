import { CommandHandler, ICommandHandler } from '@nestjs/cqrs';
import { GenerateHybridGroupsCommand } from '../generate-hybrid-groups.command';
import { HybridService } from '@application/services/hybrid.service';

export interface HybridGroupsResult {
  competitionId: string;
  groupsCreated: number;
}

@CommandHandler(GenerateHybridGroupsCommand)
export class GenerateHybridGroupsHandler implements ICommandHandler<GenerateHybridGroupsCommand> {
  constructor(private readonly hybrid: HybridService) {}

  async execute(command: GenerateHybridGroupsCommand): Promise<HybridGroupsResult> {
    const { competitionId, groups } = command.input;
    const created = await this.hybrid.generateGroups(competitionId, groups);
    return { competitionId, groupsCreated: created.length };
  }
}
