import { CreateStageInput } from '@interfaces/graphql/inputs/create-stage.input';

export class CreateStageCommand {
  constructor(public readonly input: CreateStageInput) {}
}
