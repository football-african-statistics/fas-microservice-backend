import { Resolver, Mutation, Args, ID } from '@nestjs/graphql';
import { CommandBus } from '@nestjs/cqrs';
import { UseGuards } from '@nestjs/common';
import { JwtAuthGuard, RolesGuard, Roles } from '@fas/shared';

import { GenerateHybridGroupsCommand } from '@application/commands/hybrid/generate-hybrid-groups.command';
import { GenerateHybridKnockoutCommand } from '@application/commands/hybrid/generate-hybrid-knockout.command';
import { GenerateHybridGroupsInput } from '@interfaces/graphql/inputs/generate-hybrid-groups.input';
import {
  HybridGroupsResultType,
  HybridKnockoutResultType,
} from '@interfaces/graphql/types/hybrid-result.type';

@Resolver()
export class HybridResolver {
  constructor(private readonly commandBus: CommandBus) {}

  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('SUPER_ADMIN')
  @Mutation(() => HybridGroupsResultType, {
    name: 'hybridGroupsGenerate',
    description:
      'Create group stages (mini-leagues) for a hybrid competition. Requires SUPER_ADMIN.',
  })
  async hybridGroupsGenerate(@Args('input') input: GenerateHybridGroupsInput) {
    return this.commandBus.execute(new GenerateHybridGroupsCommand(input));
  }

  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('SUPER_ADMIN')
  @Mutation(() => HybridKnockoutResultType, {
    name: 'hybridKnockoutGenerate',
    description:
      'Generate the knockout bracket from group qualifiers. Usually automatic when the group stage finishes; this forces it. Requires SUPER_ADMIN.',
  })
  async hybridKnockoutGenerate(@Args('competitionId', { type: () => ID }) competitionId: string) {
    return this.commandBus.execute(new GenerateHybridKnockoutCommand(competitionId));
  }
}
