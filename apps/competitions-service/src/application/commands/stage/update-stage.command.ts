import { UpdateStageInput } from '@interfaces/graphql/inputs/update-stage.input';

export class UpdateStageCommand {
  constructor(public readonly input: UpdateStageInput) {}
}
