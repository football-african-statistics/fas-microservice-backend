export class CreateAssociationCommand {
  public readonly name: string;
  public readonly code: string;
  public readonly confederationId: string;

  constructor(data: { name: string; code: string; confederationId: string }) {
    this.name = data.name;
    this.code = data.code;
    this.confederationId = data.confederationId;
  }
}
