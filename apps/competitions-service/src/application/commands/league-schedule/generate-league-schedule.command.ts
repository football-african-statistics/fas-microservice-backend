import { GenerateLeagueScheduleInput } from '@interfaces/graphql/inputs/generate-league-schedule.input';

export class GenerateLeagueScheduleCommand {
  constructor(public readonly input: GenerateLeagueScheduleInput) {}
}
