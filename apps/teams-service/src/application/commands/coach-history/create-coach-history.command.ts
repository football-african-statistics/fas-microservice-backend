export class CreateCoachHistoryCommand {
  public readonly coachId: string;
  public readonly teamName: string;
  public readonly countryCode: string;
  public readonly role?: string;
  public readonly startYear: number;
  public readonly endYear?: number;
  public readonly achievementBadge?: string;

  constructor(data: {
    coachId: string;
    teamName: string;
    countryCode: string;
    role?: string;
    startYear: number;
    endYear?: number;
    achievementBadge?: string;
  }) {
    this.coachId = data.coachId;
    this.teamName = data.teamName;
    this.countryCode = data.countryCode;
    this.role = data.role;
    this.startYear = data.startYear;
    this.endYear = data.endYear;
    this.achievementBadge = data.achievementBadge;
  }
}
