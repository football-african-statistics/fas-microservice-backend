import { UpdateCountryInput } from '@interfaces/graphql/inputs/country/update-country.input';

export class UpdateCountryCommand {
  constructor(public readonly input: UpdateCountryInput) {}
}
