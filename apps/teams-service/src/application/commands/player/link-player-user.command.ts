export class LinkPlayerUserCommand {
  constructor(
    public readonly playerId: string,
    // Cognito sub of the account to link, or null to unlink.
    public readonly userId: string | null,
  ) {}
}
