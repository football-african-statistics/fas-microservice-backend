import { UpdateCoachTacticalAttributeInput } from '@interfaces/graphql/inputs/update-coach-tactical-attribute.input';

export class UpdateCoachTacticalAttributeCommand {
  constructor(public readonly input: UpdateCoachTacticalAttributeInput) {}
}
