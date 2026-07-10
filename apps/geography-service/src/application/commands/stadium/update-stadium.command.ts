export class UpdateStadiumCommand {
  constructor(
    public readonly id: string,
    public readonly name?: string,
    public readonly cityId?: string,
    public readonly capacity?: number,
  ) {}
}
