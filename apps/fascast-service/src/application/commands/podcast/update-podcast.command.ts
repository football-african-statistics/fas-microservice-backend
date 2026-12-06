import { UpdatePodcastInput } from '@interfaces/graphql/inputs/fascast.inputs';

export class UpdatePodcastCommand {
  constructor(public readonly input: UpdatePodcastInput) {}
}
