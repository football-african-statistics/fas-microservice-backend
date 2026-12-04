import { UpdateCoachInput } from '@interfaces/graphql/inputs/update-coach.input';

export class UpdateCoachCommand {
  constructor(public readonly input: UpdateCoachInput) {}
}
