export class CreateCountryCommand {
  public readonly continentId: string;
  public readonly name: string;
  public readonly isoCode: string;
  public readonly cafMember: boolean;

  constructor(data: { continentId: string; name: string; isoCode: string; cafMember: boolean }) {
    this.continentId = data.continentId;
    this.name = data.name;
    this.isoCode = data.isoCode;
    this.cafMember = data.cafMember;
  }
}
