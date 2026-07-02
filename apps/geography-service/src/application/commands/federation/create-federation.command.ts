export class CreateFederationCommand {
  public readonly name: string;
  public readonly confederationId: string;
  public readonly countryCode: string;

  constructor(data: { name: string; confederationId: string; countryCode: string }) {
    this.name = data.name;
    this.confederationId = data.confederationId;
    this.countryCode = data.countryCode;
  }
}
