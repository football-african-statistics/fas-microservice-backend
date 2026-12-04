import { CreateSquadCallUpInput } from '@interfaces/graphql/inputs/create-squad-call-up.input';

export class CreateSquadCallUpCommand {
  constructor(public readonly input: CreateSquadCallUpInput) {}
}
