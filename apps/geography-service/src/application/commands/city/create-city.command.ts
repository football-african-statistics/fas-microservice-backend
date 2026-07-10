export class CreateCityCommand {
  public readonly name: string;
  public readonly countryId: string;

  constructor(data: { name: string; countryId: string }) {
    this.name = data.name;
    this.countryId = data.countryId;
  }
}
