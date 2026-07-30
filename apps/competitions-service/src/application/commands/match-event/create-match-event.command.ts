import { CreateMatchEventInput } from '@interfaces/graphql/inputs/create-match-event.input';

export class CreateMatchEventCommand {
  constructor(public readonly input: CreateMatchEventInput) {}
}
