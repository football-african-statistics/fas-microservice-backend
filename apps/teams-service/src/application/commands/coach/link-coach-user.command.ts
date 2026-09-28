export class LinkCoachUserCommand {
  constructor(
    public readonly coachId: string,
    // Cognito sub of the account to link, or null to unlink.
    public readonly userId: string | null,
  ) {}
}
