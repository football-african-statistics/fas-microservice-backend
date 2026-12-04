import { CreateRefereeInput } from '@interfaces/graphql/inputs/create-referee.input';

export class CreateRefereeCommand {
  constructor(public readonly input: CreateRefereeInput) {}
}
