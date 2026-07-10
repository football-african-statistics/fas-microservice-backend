export class UpdatePlayerCommand {
  constructor(
    public readonly id: string,
    public readonly firstName?: string,
    public readonly lastName?: string,
    public readonly dateOfBirth?: string,
    public readonly nationality?: string,
    public readonly position?: string,
    public readonly teamId?: string,
    public readonly shirtNumber?: number,
    public readonly heightCm?: number,
    public readonly weightKg?: number,
    public readonly preferredFoot?: string,
    public readonly isActive?: boolean,
    public readonly dataTier?: string,
  ) {}
}
