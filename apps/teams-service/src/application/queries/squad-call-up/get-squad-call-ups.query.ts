export class GetSquadCallUpsQuery {
  constructor(
    public readonly teamId: string,
    // When true, only PUBLISHED call-ups are returned (public view).
    public readonly publishedOnly: boolean = false,
  ) {}
}
