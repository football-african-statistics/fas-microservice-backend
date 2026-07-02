export class UpdateFederationCommand {
  constructor(
    public readonly id: string,
    public readonly name?: string,
    public readonly confederationId?: string,
    public readonly countryCode?: string,
  ) {}
}
