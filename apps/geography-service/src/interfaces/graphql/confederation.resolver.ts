import { Resolver, Query, Args, Mutation, ID, ObjectType } from '@nestjs/graphql';
import { CommandBus, QueryBus } from '@nestjs/cqrs';
import { UseGuards } from '@nestjs/common';
import { JwtAuthGuard, RolesGuard, Roles, Paginated, PaginationArgs } from '@fas/shared';
import { ConfederationType } from '@interfaces/graphql/types/confederation.type';
import { GetConfederationsQuery } from '@application/queries/confederation/get-confederations.query';
import { GetConfederationByIdQuery } from '@application/queries/confederation/get-confederation-by-id.query';
import { CreateConfederationInput } from '@interfaces/graphql/inputs/confederation/create-confederation.input';
import { CreateConfederationCommand } from '@application/commands/confederation/create-confederation.command';
import { UpdateConfederationInput } from '@interfaces/graphql/inputs/confederation/update-confederation.input';
import { UpdateConfederationCommand } from '@application/commands/confederation/update-confederation.command';
import { DeleteConfederationCommand } from '@application/commands/confederation/delete-confederation.command';

@ObjectType()
class ConfederationsResponse extends Paginated(ConfederationType) {}

@Resolver(() => ConfederationType)
export class ConfederationResolver {
  constructor(
    private readonly queryBus: QueryBus,
    private readonly commandBus: CommandBus,
  ) {}

  @Query(() => ConfederationsResponse, {
    name: 'confederations',
    description: 'List all confederations (paginated)',
  })
  async getConfederations(@Args() { page, limit }: PaginationArgs) {
    return this.queryBus.execute(new GetConfederationsQuery(page, limit));
  }

  @Query(() => ConfederationType, {
    name: 'confederation',
    nullable: true,
    description: 'Get a single confederation by ID',
  })
  async getConfederation(@Args('id', { type: () => ID }) id: string) {
    return this.queryBus.execute(new GetConfederationByIdQuery(id));
  }

  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('SUPER_ADMIN')
  @Mutation(() => ConfederationType, {
    name: 'confederationCreate',
    description: 'Create a new confederation. Requires SUPER_ADMIN.',
  })
  async confederationCreate(@Args('input') input: CreateConfederationInput) {
    return this.commandBus.execute(new CreateConfederationCommand({ ...input }));
  }

  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('SUPER_ADMIN')
  @Mutation(() => ConfederationType, {
    name: 'confederationUpdate',
    description: 'Update a confederation. Requires SUPER_ADMIN.',
  })
  async confederationUpdate(
    @Args('id', { type: () => ID }) id: string,
    @Args('input') input: UpdateConfederationInput,
  ) {
    return this.commandBus.execute(new UpdateConfederationCommand(id, input.name, input.acronym));
  }

  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('SUPER_ADMIN')
  @Mutation(() => Boolean, {
    name: 'confederationDelete',
    description: 'Delete a confederation. Requires SUPER_ADMIN.',
  })
  async confederationDelete(@Args('id', { type: () => ID }) id: string): Promise<boolean> {
    return this.commandBus.execute(new DeleteConfederationCommand(id));
  }
}
