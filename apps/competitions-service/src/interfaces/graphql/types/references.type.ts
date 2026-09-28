import { ObjectType, Field, ID, Directive } from '@nestjs/graphql';

/**
 * Federation reference stubs for entities OWNED by teams-service. Competitions
 * only holds the id; the gateway routes any other field (name, firstName, ...)
 * to the teams subgraph via its @ResolveReference. `resolvable: false` tells the
 * composer this subgraph cannot resolve the entity itself — it just points to it.
 *
 * The GraphQL type name MUST match the one teams-service registers (the NestJS
 * class name there is `TeamType` / `PlayerType`), so we override the name here.
 */
@ObjectType('TeamType')
@Directive('@key(fields: "id", resolvable: false)')
export class TeamReference {
  @Field(() => ID)
  id!: string;
}

@ObjectType('PlayerType')
@Directive('@key(fields: "id", resolvable: false)')
export class PlayerReference {
  @Field(() => ID)
  id!: string;
}
