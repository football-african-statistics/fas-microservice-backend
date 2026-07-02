export class CreateConfederationCommand {
  public readonly name: string;
  public readonly acronym: string;

  constructor(data: { name: string; acronym: string }) {
    this.name = data.name;
    this.acronym = data.acronym;
  }
}
