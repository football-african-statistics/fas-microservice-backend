export class UpdateFeaturedTeamCommand {
  constructor(
    public readonly id: string,
    public readonly featuredReason?: string,
    public readonly endDate?: string,
    public readonly isActive?: boolean,
  ) {}
}
