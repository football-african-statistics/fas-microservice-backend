import { Resolver, Query, Args, Mutation } from '@nestjs/graphql';
import { CommandBus, QueryBus } from '@nestjs/cqrs';
import { CountryType } from './types/country.type';
import { GetCountriesQuery } from '../../application/queries/get-countries.query';
import { GetCountryByIdQuery } from '../../application/queries/get-country-by-id.query';
import { CreateCountryCommand } from '../../application/commands/create-country.command';
import { CreateCountryInput } from './inputs/create-country.input';

@Resolver(() => CountryType)
export class CountryResolver {
  constructor(
    private readonly queryBus: QueryBus,
    private readonly commandBus: CommandBus,
  ) {}

  @Query(() => [CountryType], { name: 'countries' })
  async getCountries(): Promise<CountryType[]> {
    return this.queryBus.execute(new GetCountriesQuery());
  }

  @Query(() => CountryType, { name: 'country', nullable: true })
  async getCountry(@Args('id') id: string): Promise<CountryType | null> {
    return this.queryBus.execute(new GetCountryByIdQuery(id));
  }

  @Mutation(() => CountryType)
  async createCountry(@Args('input') input: CreateCountryInput): Promise<CountryType> {
    return this.commandBus.execute(
      new CreateCountryCommand(input.name, input.isoCode, input.flagEmoji, input.cafMember),
    );
  }
}
