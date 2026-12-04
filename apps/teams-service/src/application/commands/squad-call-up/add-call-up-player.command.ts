import { AddCallUpPlayerInput } from '@interfaces/graphql/inputs/add-call-up-player.input';

export class AddCallUpPlayerCommand {
  constructor(public readonly input: AddCallUpPlayerInput) {}
}
