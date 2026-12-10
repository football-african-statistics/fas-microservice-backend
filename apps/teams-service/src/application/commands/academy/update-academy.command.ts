import { UpdateAcademyInput } from '@interfaces/graphql/inputs/update-academy.input';

export class UpdateAcademyCommand {
  constructor(public readonly input: UpdateAcademyInput) {}
}
