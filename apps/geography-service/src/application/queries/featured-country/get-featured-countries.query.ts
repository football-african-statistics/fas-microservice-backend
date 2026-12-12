export class GetFeaturedCountriesQuery {
  constructor(
    public readonly page = 1,
    public readonly limit = 20,
    public readonly activeOnly = false,
  ) {}
}
