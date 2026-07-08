export class UpdateAssociationCommand {
  constructor(
    public readonly id: string,
    public readonly name?: string,
    public readonly code?: string,
    public readonly confederationId?: string,
  ) {}
}
