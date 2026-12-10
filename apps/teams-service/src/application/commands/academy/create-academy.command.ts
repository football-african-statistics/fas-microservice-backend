import { CreateAcademyInput } from '@interfaces/graphql/inputs/create-academy.input';

export class CreateAcademyCommand {
  constructor(public readonly input: CreateAcademyInput) {}
}
