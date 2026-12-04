import { UpsertPlayerMatchStatisticInput } from '@interfaces/graphql/inputs/upsert-player-match-statistic.input';

export class UpsertPlayerMatchStatisticCommand {
  constructor(public readonly input: UpsertPlayerMatchStatisticInput) {}
}
