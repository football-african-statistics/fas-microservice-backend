import { CreateFeaturedCountryInput } from '@interfaces/graphql/inputs/featured-country/create-featured-country.input';

export class CreateFeaturedCountryCommand {
  constructor(public readonly input: CreateFeaturedCountryInput) {}
}
