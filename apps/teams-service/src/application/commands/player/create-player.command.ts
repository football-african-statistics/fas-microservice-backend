import { CreatePlayerInput } from '@interfaces/graphql/inputs/create-player.input';

export class CreatePlayerCommand {
  constructor(public readonly input: CreatePlayerInput) {}
}
