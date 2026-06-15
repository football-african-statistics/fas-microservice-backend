/**
 * Example command. Replace with your domain-specific command.
 * Commands mutate state → write to PostgreSQL → emit event → sync to MongoDB.
 */
export class CreateExampleCommand {
  constructor(
    public readonly name: string,
    public readonly data: Record<string, unknown>,
  ) {}
}
