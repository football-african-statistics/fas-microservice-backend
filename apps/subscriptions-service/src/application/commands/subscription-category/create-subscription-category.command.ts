export class CreateSubscriptionCategoryCommand {
  constructor(
    public readonly code: string,
    public readonly displayName: string,
    public readonly uiSortOrder?: number,
    public readonly isActive?: boolean,
  ) {}
}
