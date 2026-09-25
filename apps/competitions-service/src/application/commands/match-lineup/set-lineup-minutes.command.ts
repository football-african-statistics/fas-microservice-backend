import { SetLineupMinutesInput } from '@interfaces/graphql/inputs/set-lineup-minutes.input';

export class SetLineupMinutesCommand {
  constructor(public readonly input: SetLineupMinutesInput) {}
}
