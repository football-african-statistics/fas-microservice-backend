import { Resolver, Mutation, Args } from '@nestjs/graphql';
import { CommandBus } from '@nestjs/cqrs';
import { UseGuards } from '@nestjs/common';
import { JwtAuthGuard, RolesGuard, Roles } from '@fas/shared';

import { GenerateLeagueScheduleCommand } from '@application/commands/league-schedule/generate-league-schedule.command';
import { GenerateLeagueScheduleInput } from '@interfaces/graphql/inputs/generate-league-schedule.input';
import { GeneratedScheduleType } from '@interfaces/graphql/types/generated-schedule.type';

@Resolver(() => GeneratedScheduleType)
export class LeagueScheduleResolver {
  constructor(private readonly commandBus: CommandBus) {}

  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('SUPER_ADMIN')
  @Mutation(() => GeneratedScheduleType, {
    name: 'leagueScheduleGenerate',
    description:
      'Generate a full home-and-away round-robin schedule (fixtures + matches) for a league stage. Requires SUPER_ADMIN.',
  })
  async leagueScheduleGenerate(@Args('input') input: GenerateLeagueScheduleInput) {
    return this.commandBus.execute(new GenerateLeagueScheduleCommand(input));
  }
}
