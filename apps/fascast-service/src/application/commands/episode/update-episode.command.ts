import { UpdateEpisodeInput } from '@interfaces/graphql/inputs/fascast.inputs';

export class UpdateEpisodeCommand {
  constructor(public readonly input: UpdateEpisodeInput) {}
}
