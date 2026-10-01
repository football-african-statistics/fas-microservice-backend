import { UpdateNewsInput } from '@interfaces/graphql/inputs/update-news.input';

export class UpdateNewsCommand {
  constructor(public readonly input: UpdateNewsInput) {}
}
