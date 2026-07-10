export class CreateTeamCommand {
  public readonly name: string;
  public readonly federationId: string;
  public readonly logoUrl?: string;
  public readonly isNationalTeam?: boolean;
  public readonly teamGender?: string;

  constructor(data: {
    name: string;
    federationId: string;
    logoUrl?: string;
    isNationalTeam?: boolean;
    teamGender?: string;
  }) {
    this.name = data.name;
    this.federationId = data.federationId;
    this.logoUrl = data.logoUrl;
    this.isNationalTeam = data.isNationalTeam;
    this.teamGender = data.teamGender;
  }
}
