import { Resolver, Query, Args, Mutation, ID, ObjectType } from '@nestjs/graphql';
import { CommandBus, QueryBus } from '@nestjs/cqrs';
import { UseGuards } from '@nestjs/common';
import { JwtAuthGuard, RolesGuard, Roles, Paginated, PaginationArgs } from '@fas/shared';
import { FederationType } from './types/federation.type';
import { GetFederationsQuery } from '../../application/queries/federation/get-federations.query';
import { GetFederationByIdQuery } from '../../application/queries/federation/get-federation-by-id.query';
import { CreateFederationCommand } from '../../application/commands/federation/create-federation.command';
import { UpdateFederationCommand } from '../../application/commands/federation/update-federation.command';
import { DeleteFederationCommand } from '../../application/commands/federation/delete-federation.command';
import { CreateFederationInput } from './inputs/create-federation.input';
import { UpdateFederationInput } from './inputs/update-federation.input';

@ObjectType()
class FederationsResponse extends Paginated(FederationType) {}

@Resolver(() => FederationType)
export class FederationResolver {
  constructor(
    private readonly queryBus: QueryBus,
    private readonly commandBus: CommandBus,
  ) {}

  @Query(() => FederationsResponse, {
    name: 'federations',
    description: 'List all federations (paginated)',
  })
  async getFederations(@Args() { page, limit }: PaginationArgs) {
    return this.queryBus.execute(new GetFederationsQuery(page, limit));
  }

  @Query(() => FederationType, {
    name: 'federation',
    nullable: true,
    description: 'Get a single federation by ID',
  })
  async getFederation(@Args('id', { type: () => ID }) id: string) {
    return this.queryBus.execute(new GetFederationByIdQuery(id));
  }

  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('SUPER_ADMIN')
  @Mutation(() => FederationType, {
    name: 'federationCreate',
    description: 'Create a new federation. Requires SUPER_ADMIN.',
  })
  async federationCreate(@Args('input') input: CreateFederationInput) {
    return this.commandBus.execute(new CreateFederationCommand({ ...input }));
  }

  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('SUPER_ADMIN')
  @Mutation(() => FederationType, {
    name: 'federationUpdate',
    description: 'Update a federation. Requires SUPER_ADMIN.',
  })
  async federationUpdate(
    @Args('id', { type: () => ID }) id: string,
    @Args('input') input: UpdateFederationInput,
  ) {
    return this.commandBus.execute(
      new UpdateFederationCommand(id, input.name, input.confederationId, input.countryCode),
    );
  }

  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('SUPER_ADMIN')
  @Mutation(() => Boolean, {
    name: 'federationDelete',
    description: 'Delete a federation. Requires SUPER_ADMIN.',
  })
  async federationDelete(@Args('id', { type: () => ID }) id: string): Promise<boolean> {
    return this.commandBus.execute(new DeleteFederationCommand(id));
  }
}
