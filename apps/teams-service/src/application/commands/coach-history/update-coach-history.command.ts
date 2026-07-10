export class UpdateCoachHistoryCommand {
  constructor(
    public readonly id: string,
    public readonly teamName?: string,
    public readonly countryCode?: string,
    public readonly role?: string,
    public readonly startYear?: number,
    public readonly endYear?: number,
    public readonly achievementBadge?: string,
  ) {}
}
