import { UpdateFeaturedTeamInput } from '@interfaces/graphql/inputs/update-featured-team.input';

export class UpdateFeaturedTeamCommand {
  constructor(public readonly input: UpdateFeaturedTeamInput) {}
}
