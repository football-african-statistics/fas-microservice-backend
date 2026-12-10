import { Resolver, Query, Args, Mutation, ID, ObjectType } from '@nestjs/graphql';
import { CommandBus, QueryBus } from '@nestjs/cqrs';
import { UseGuards } from '@nestjs/common';
import { JwtAuthGuard, RolesGuard, Roles, Paginated } from '@fas/shared';

import { AcademiesArgs } from '@interfaces/graphql/args/academies.args';
import { GetAcademiesQuery } from '@application/queries/academy/get-academies.query';
import { GetAcademyByIdQuery } from '@application/queries/academy/get-academy-by-id.query';
import { CreateAcademyCommand } from '@application/commands/academy/create-academy.command';
import { UpdateAcademyCommand } from '@application/commands/academy/update-academy.command';
import { DeleteAcademyCommand } from '@application/commands/academy/delete-academy.command';
import { CreateAcademyInput } from '@interfaces/graphql/inputs/create-academy.input';
import { UpdateAcademyInput } from '@interfaces/graphql/inputs/update-academy.input';
import { AcademyType } from '@interfaces/graphql/types/academy.type';

@ObjectType()
class AcademiesResponse extends Paginated(AcademyType) {}

@Resolver(() => AcademyType)
export class AcademyResolver {
  constructor(
    private readonly queryBus: QueryBus,
    private readonly commandBus: CommandBus,
  ) {}

  @Query(() => AcademiesResponse, {
    name: 'academies',
    description: 'List youth football academies, optionally by country, gender or age group.',
  })
  async getAcademies(@Args() args: AcademiesArgs) {
    return this.queryBus.execute(Object.assign(new GetAcademiesQuery(), args));
  }

  @Query(() => AcademyType, {
    name: 'academy',
    nullable: true,
    description: 'Get a single academy by ID.',
  })
  async getAcademy(@Args('id', { type: () => ID }) id: string) {
    return this.queryBus.execute(new GetAcademyByIdQuery(id));
  }

  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('SUPER_ADMIN', 'CLUB_ADMIN')
  @Mutation(() => AcademyType, { name: 'academyCreate' })
  async academyCreate(@Args('input') input: CreateAcademyInput) {
    return this.commandBus.execute(new CreateAcademyCommand(input));
  }

  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('SUPER_ADMIN', 'CLUB_ADMIN')
  @Mutation(() => AcademyType, { name: 'academyUpdate' })
  async academyUpdate(@Args('input') input: UpdateAcademyInput) {
    return this.commandBus.execute(new UpdateAcademyCommand(input));
  }

  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('SUPER_ADMIN', 'CLUB_ADMIN')
  @Mutation(() => Boolean, { name: 'academyDelete' })
  async academyDelete(@Args('id', { type: () => ID }) id: string): Promise<boolean> {
    return this.commandBus.execute(new DeleteAcademyCommand(id));
  }
}
