import { UpsertTeamMatchStatisticInput } from '@interfaces/graphql/inputs/upsert-team-match-statistic.input';

export class UpsertTeamMatchStatisticCommand {
  constructor(public readonly input: UpsertTeamMatchStatisticInput) {}
}
