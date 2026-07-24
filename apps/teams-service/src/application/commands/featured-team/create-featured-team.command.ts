import { CreateFeaturedTeamInput } from '@interfaces/graphql/inputs/create-featured-team.input';

export class CreateFeaturedTeamCommand {
  constructor(public readonly input: CreateFeaturedTeamInput) {}
}
