export class UpdateTeamCommand {
  constructor(
    public readonly id: string,
    public readonly name?: string,
    public readonly federationId?: string,
    public readonly logoUrl?: string,
    public readonly isNationalTeam?: boolean,
    public readonly teamGender?: string,
  ) {}
}
