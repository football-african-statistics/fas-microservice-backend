import { UpdateCityInput } from "@interfaces/graphql/inputs/city/update-city.input";

export class UpdateCityCommand {
  constructor(
    public readonly input: UpdateCityInput
  ) { }
}
