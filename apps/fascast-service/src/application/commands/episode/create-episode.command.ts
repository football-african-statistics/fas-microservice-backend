import { CreateEpisodeInput } from '@interfaces/graphql/inputs/fascast.inputs';

export class CreateEpisodeCommand {
  constructor(
    public readonly input: CreateEpisodeInput,
    public readonly authorUserId?: string,
  ) {}
}
