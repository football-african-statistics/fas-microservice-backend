export class CreateCoachTacticalAttributeCommand {
  public readonly code: string;
  public readonly displayName: string;
  public readonly description?: string;

  constructor(data: { code: string; displayName: string; description?: string }) {
    this.code = data.code;
    this.displayName = data.displayName;
    this.description = data.description;
  }
}
