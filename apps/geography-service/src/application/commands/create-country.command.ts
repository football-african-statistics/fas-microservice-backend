export class CreateCountryCommand {
  constructor(
    public readonly name: string,
    public readonly isoCode: string,
    public readonly flagEmoji: string | undefined,
    public readonly cafMember: boolean,
  ) {}
}
