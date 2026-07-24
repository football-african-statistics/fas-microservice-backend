import { UpdatePlayerInput } from '@interfaces/graphql/inputs/update-player.input';

export class UpdatePlayerCommand {
  constructor(public readonly input: UpdatePlayerInput) {}
}
