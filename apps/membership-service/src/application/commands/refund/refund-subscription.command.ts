export class RefundSubscriptionCommand {
  constructor(
    public readonly subscriptionId: string,
    public readonly reason: string,
  ) {}
}
