export class UpdateFederationCommand {
  constructor(
    public readonly id: string,
    public readonly name?: string,
    public readonly code?: string,
    public readonly confederationId?: string,
    public readonly associationId?: string,
    public readonly countryId?: string,
  ) {}
}
