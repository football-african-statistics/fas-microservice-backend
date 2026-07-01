export class GetContinentsQuery {
  constructor(
    public readonly page: number = 1,
    public readonly limit: number = 10,
    public readonly name?: string | undefined,
  ) {}
}
