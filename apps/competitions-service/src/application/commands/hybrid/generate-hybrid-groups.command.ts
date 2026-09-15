import { GenerateHybridGroupsInput } from '@interfaces/graphql/inputs/generate-hybrid-groups.input';

export class GenerateHybridGroupsCommand {
  constructor(public readonly input: GenerateHybridGroupsInput) {}
}
