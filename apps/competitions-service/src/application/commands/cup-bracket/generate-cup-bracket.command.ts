import { GenerateCupBracketInput } from '@interfaces/graphql/inputs/generate-cup-bracket.input';

export class GenerateCupBracketCommand {
  constructor(public readonly input: GenerateCupBracketInput) {}
}
