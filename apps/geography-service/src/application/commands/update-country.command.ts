export class UpdateCountryCommand {
  constructor(
    public readonly id: string,
    public readonly name?: string,
    public readonly isoCode?: string,
    public readonly flagEmoji?: string,
    public readonly cafMember?: boolean,
  ) {}
}
