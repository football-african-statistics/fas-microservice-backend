import { Resolver, Query, Args, Mutation, ID, ObjectType } from '@nestjs/graphql';
import { CommandBus, QueryBus } from '@nestjs/cqrs';
import { UseGuards } from '@nestjs/common';
import { JwtAuthGuard, RolesGuard, Roles, Paginated, PaginationArgs } from '@fas/shared';

import { GetAssociationsQuery } from '@application/queries/association/get-associations.query';
import { GetAssociationByIdQuery } from '@application/queries/association/get-association-by-id.query';
import { CreateAssociationCommand } from '@application/commands/association/create-association.command';
import { UpdateAssociationCommand } from '@application/commands/association/update-association.command';
import { DeleteAssociationCommand } from '@application/commands/association/delete-association.command';
import { CreateAssociationInput } from '@interfaces/graphql/inputs/association/create-association.input';
import { UpdateAssociationInput } from '@interfaces/graphql/inputs/association/update-association.input';
import { AssociationType } from '@interfaces/graphql/types/association.type';

@ObjectType()
class AssociationsResponse extends Paginated(AssociationType) {}

@Resolver(() => AssociationType)
export class AssociationResolver {
  constructor(
    private readonly queryBus: QueryBus,
    private readonly commandBus: CommandBus,
  ) {}

  @Query(() => AssociationsResponse, {
    name: 'associations',
    description: 'List all associations (paginated)',
  })
  async getAssociations(@Args() { page, limit }: PaginationArgs) {
    return this.queryBus.execute(new GetAssociationsQuery(page, limit));
  }

  @Query(() => AssociationType, {
    name: 'association',
    nullable: true,
    description: 'Get a single association by ID',
  })
  async getAssociation(@Args('id', { type: () => ID }) id: string) {
    return this.queryBus.execute(new GetAssociationByIdQuery(id));
  }

  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('SUPER_ADMIN')
  @Mutation(() => AssociationType, {
    name: 'associationCreate',
    description: 'Create a new association. Requires SUPER_ADMIN.',
  })
  async associationCreate(@Args('input') input: CreateAssociationInput) {
    return this.commandBus.execute(new CreateAssociationCommand({ ...input }));
  }

  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('SUPER_ADMIN')
  @Mutation(() => AssociationType, {
    name: 'associationUpdate',
    description: 'Update an association. Requires SUPER_ADMIN.',
  })
  async associationUpdate(
    @Args('id', { type: () => ID }) id: string,
    @Args('input') input: UpdateAssociationInput,
  ) {
    return this.commandBus.execute(
      new UpdateAssociationCommand(id, input.name, input.code, input.confederationId),
    );
  }

  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('SUPER_ADMIN')
  @Mutation(() => Boolean, {
    name: 'associationDelete',
    description: 'Delete an association. Requires SUPER_ADMIN.',
  })
  async associationDelete(@Args('id', { type: () => ID }) id: string): Promise<boolean> {
    return this.commandBus.execute(new DeleteAssociationCommand(id));
  }
}
