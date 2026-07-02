export class UpdateConfederationCommand {
  constructor(
    public readonly id: string,
    public readonly name?: string,
    public readonly acronym?: string,
  ) {}
}
