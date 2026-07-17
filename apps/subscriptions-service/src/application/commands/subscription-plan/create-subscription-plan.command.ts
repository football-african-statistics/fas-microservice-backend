export class CreateSubscriptionPlanCommand {
  constructor(
    public readonly categoryId: string,
    public readonly code: string,
    public readonly name: string,
    public readonly priceAnnual: number,
    public readonly requiresVerification?: boolean,
    public readonly hasContactAccess?: boolean,
    public readonly hasTransferAccess?: boolean,
  ) {}
}
