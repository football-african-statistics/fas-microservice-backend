import { UpdateFeaturedCountryInput } from '@interfaces/graphql/inputs/featured-country/update-featured-country.input';

export class UpdateFeaturedCountryCommand {
  constructor(public readonly input: UpdateFeaturedCountryInput) {}
}
