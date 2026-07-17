export class CreateUserSubscriptionCommand {
  constructor(
    public readonly userId: string,
    public readonly planId: string,
    public readonly startDate: string,
    public readonly endDate: string,
    public readonly autoRenew?: boolean,
  ) {}
}
