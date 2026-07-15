import { Resolver, Query, Args, Mutation, ID, ObjectType, ResolveField, Parent } from '@nestjs/graphql';
import { CommandBus, QueryBus } from '@nestjs/cqrs';
import { UseGuards } from '@nestjs/common';
import { JwtAuthGuard, RolesGuard, Roles, Paginated, PaginationArgs } from '@fas/shared';
import { CountryType } from '@interfaces/graphql/types/country.type';
import { GetCountriesQuery } from '@application/queries/country/get-countries.query';
import { GetCountryByIdQuery } from '@application/queries/country/get-country-by-id.query';
import { CreateCountryInput } from '@interfaces/graphql/inputs/country/create-country.input';
import { CreateCountryCommand } from '@application/commands/country/create-country.command';
import { UpdateCountryInput } from '@interfaces/graphql/inputs/country/update-country.input';
import { UpdateCountryCommand } from '@application/commands/country/update-country.command';
import { DeleteCountryCommand } from '@application/commands/country/delete-country.command';
import { ContinentType } from '@interfaces/graphql/types/continent.type';
import { ContinentLoader } from '@infrastructure/dataloaders/continent.loader';
import { CountryOrmEntity } from '@infrastructure/persistence/postgres/entities/country.orm-entity';

@ObjectType()
class CountriesResponse extends Paginated(CountryType) { }

@Resolver(() => CountryType)
export class CountryResolver {
  constructor(
    private readonly queryBus: QueryBus,
    private readonly commandBus: CommandBus,
    private readonly continentLoader: ContinentLoader,
  ) { }

  @Query(() => CountriesResponse, {
    name: 'countries',
    description: 'List all African countries (paginated)',
  })
  async getCountries(@Args() { page, limit }: PaginationArgs) {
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
    return this.commandBus.execute(new CreateCountryCommand({ ...input }));
  }

  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('SUPER_ADMIN')
  @Mutation(() => CountryType, {
    name: 'countryUpdate',
    description: 'Update an existing country. Requires SUPER_ADMIN.',
  })
  async countryUpdate(
    @Args('input') input: UpdateCountryInput,
  ): Promise<CountryType> {
    return this.commandBus.execute(
      new UpdateCountryCommand({ ...input }),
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

  @ResolveField(() => ContinentType, { nullable: true })
  async continent(@Parent() country: CountryOrmEntity) {
    if (!country.continentId) return null;
    return this.continentLoader.load(country.continentId);
  }
}
