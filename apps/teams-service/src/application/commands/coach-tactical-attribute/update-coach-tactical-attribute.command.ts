export class UpdateCoachTacticalAttributeCommand {
  constructor(
    public readonly id: string,
    public readonly code?: string,
    public readonly displayName?: string,
    public readonly description?: string,
    public readonly isActive?: boolean,
  ) {}
}
