export class CreateFeaturedTeamCommand {
  public readonly teamId: string;
  public readonly confederationId: string;
  public readonly featuredReason?: string;
  public readonly startDate?: string;
  public readonly endDate?: string;

  constructor(data: {
    teamId: string;
    confederationId: string;
    featuredReason?: string;
    startDate?: string;
    endDate?: string;
  }) {
    this.teamId = data.teamId;
    this.confederationId = data.confederationId;
    this.featuredReason = data.featuredReason;
    this.startDate = data.startDate;
    this.endDate = data.endDate;
  }
}
