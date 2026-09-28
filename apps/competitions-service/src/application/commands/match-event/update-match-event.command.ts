import { UpdateMatchEventInput } from '@interfaces/graphql/inputs/update-match-event.input';

export class UpdateMatchEventCommand {
  constructor(public readonly input: UpdateMatchEventInput) {}
}
