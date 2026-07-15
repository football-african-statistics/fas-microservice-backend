export class UpdateRefereeCommand {
  constructor(
    public readonly id: string,
    public readonly federationId?: string,
    public readonly firstName?: string,
    public readonly lastName?: string,
    public readonly dateOfBirth?: string,
    public readonly badgeType?: string,
    public readonly isActive?: boolean,
    public readonly nationality?: string,
    public readonly city?: string,
    public readonly isFifaBadge?: boolean,
    public readonly refereeDivision?: number,
  ) {}
}
