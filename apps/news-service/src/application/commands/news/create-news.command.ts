import { CreateNewsInput } from '@interfaces/graphql/inputs/create-news.input';

export class CreateNewsCommand {
  constructor(
    public readonly input: CreateNewsInput,
    public readonly authorUserId?: string,
  ) {}
}
