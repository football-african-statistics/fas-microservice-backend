export class LinkRefereeUserCommand {
  constructor(
    public readonly refereeId: string,
    // Cognito sub of the account to link, or null to unlink.
    public readonly userId: string | null,
  ) {}
}
