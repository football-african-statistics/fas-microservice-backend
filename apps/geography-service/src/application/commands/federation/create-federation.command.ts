export class CreateFederationCommand {
  public readonly name: string;
  public readonly code: string;
  public readonly confederationId: string;
  public readonly associationId: string;
  public readonly countryId: string;

  constructor(data: {
    name: string;
    code: string;
    confederationId: string;
    associationId: string;
    countryId: string;
  }) {
    this.name = data.name;
    this.code = data.code;
    this.confederationId = data.confederationId;
    this.associationId = data.associationId;
    this.countryId = data.countryId;
  }
}
