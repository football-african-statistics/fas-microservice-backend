import { CreatePodcastInput } from '@interfaces/graphql/inputs/fascast.inputs';

export class CreatePodcastCommand {
  constructor(
    public readonly input: CreatePodcastInput,
    public readonly authorUserId?: string,
  ) {}
}
