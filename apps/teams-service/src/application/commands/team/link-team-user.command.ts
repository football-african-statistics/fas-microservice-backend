export class LinkTeamUserCommand {
  constructor(
    public readonly teamId: string,
    // Cognito sub of the account to link, or null to unlink.
    public readonly userId: string | null,
  ) {}
}
