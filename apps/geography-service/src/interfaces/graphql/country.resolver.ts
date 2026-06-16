import { Resolver, Query, Args, Mutation, ID, Int, ObjectType } from '@nestjs/graphql';
import { CommandBus, QueryBus } from '@nestjs/cqrs';
import { UseGuards } from '@nestjs/common';
import { JwtAuthGuard, RolesGuard, Roles, Paginated } from '@fas/shared';
import { CountryType } from './types/country.type';
import { GetCountriesQuery } from '../../application/queries/get-countries.query';
import { GetCountryByIdQuery } from '../../application/queries/get-country-by-id.query';
import { CreateCountryCommand } from '../../application/commands/create-country.command';
import { UpdateCountryCommand } from '../../application/commands/update-country.command';
import { DeleteCountryCommand } from '../../application/commands/delete-country.command';
import { CreateCountryInput } from './inputs/create-country.input';
import { UpdateCountryInput } from './inputs/update-country.input';

@ObjectType()
class CountriesResponse extends Paginated(CountryType) {}

@Resolver(() => CountryType)
export class CountryResolver {
  constructor(
    private readonly queryBus: QueryBus,
    private readonly commandBus: CommandBus,
  ) {}

  @Query(() => CountriesResponse, {
    name: 'countries',
    description: 'List all African countries (paginated)',
  })
  async getCountries(
    @Args('page', { type: () => Int, defaultValue: 1 }) page: number,
    @Args('limit', { type: () => Int, defaultValue: 20 }) limit: number,
  ) {
    return this.queryBus.execute(new GetCountriesQuery(page, limit));
  }

  @Query(() => CountryType, {
    name: 'country',
    nullable: true,
    description: 'Get a single country by ID',
  })
  async getCountry(@Args('id', { type: () => ID }) id: string): Promise<CountryType | null> {
    return this.queryBus.execute(new GetCountryByIdQuery(id));
  }

  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('SUPER_ADMIN')
  @Mutation(() => CountryType, {
    name: 'countryCreate',
    description: 'Create a new country. Requires SUPER_ADMIN.',
  })
  async countryCreate(@Args('input') input: CreateCountryInput): Promise<CountryType> {
    return this.commandBus.execute(
      new CreateCountryCommand(input.name, input.isoCode, input.flagEmoji, input.cafMember),
    );
  }

  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('SUPER_ADMIN')
  @Mutation(() => CountryType, {
    name: 'countryUpdate',
    description: 'Update an existing country. Requires SUPER_ADMIN.',
  })
  async countryUpdate(
    @Args('id', { type: () => ID }) id: string,
    @Args('input') input: UpdateCountryInput,
  ): Promise<CountryType> {
    return this.commandBus.execute(
      new UpdateCountryCommand(id, input.name, input.isoCode, input.flagEmoji, input.cafMember),
    );
  }

  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('SUPER_ADMIN')
  @Mutation(() => Boolean, {
    name: 'countryDelete',
    description: 'Delete a country by ID. Requires SUPER_ADMIN.',
  })
  async countryDelete(@Args('id', { type: () => ID }) id: string): Promise<boolean> {
    return this.commandBus.execute(new DeleteCountryCommand(id));
  }
}
