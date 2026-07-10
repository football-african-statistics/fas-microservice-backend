export class UpdateCoachAttributeScoreCommand {
  constructor(
    public readonly id: string,
    public readonly scoreValue?: number,
    public readonly isCurrent?: boolean,
  ) {}
}
