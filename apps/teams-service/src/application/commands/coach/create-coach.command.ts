export class CreateCoachCommand {
  public readonly firstName: string;
  public readonly lastName: string;
  public readonly dateOfBirth: string;
  public readonly nationality: string;
  public readonly languages: string[];
  public readonly licenseType: string;
  public readonly currentTeamId?: string;
  public readonly contractUntil?: string;
  public readonly assistantName?: string;

  constructor(data: {
    firstName: string;
    lastName: string;
    dateOfBirth: string;
    nationality: string;
    languages: string[];
    licenseType: string;
    currentTeamId?: string;
    contractUntil?: string;
    assistantName?: string;
  }) {
    this.firstName = data.firstName;
    this.lastName = data.lastName;
    this.dateOfBirth = data.dateOfBirth;
    this.nationality = data.nationality;
    this.languages = data.languages;
    this.licenseType = data.licenseType;
    this.currentTeamId = data.currentTeamId;
    this.contractUntil = data.contractUntil;
    this.assistantName = data.assistantName;
  }
}
