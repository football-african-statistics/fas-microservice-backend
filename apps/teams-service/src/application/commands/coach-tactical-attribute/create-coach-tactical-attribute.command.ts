import { CreateCoachTacticalAttributeInput } from '@interfaces/graphql/inputs/create-coach-tactical-attribute.input';

export class CreateCoachTacticalAttributeCommand {
  constructor(public readonly input: CreateCoachTacticalAttributeInput) {}
}
