export class UpdateCoachCommand {
  constructor(
    public readonly id: string,
    public readonly firstName?: string,
    public readonly lastName?: string,
    public readonly dateOfBirth?: string,
    public readonly nationality?: string,
    public readonly languages?: string[],
    public readonly licenseType?: string,
    public readonly currentTeamId?: string,
    public readonly contractUntil?: string,
    public readonly assistantName?: string,
  ) {}
}
