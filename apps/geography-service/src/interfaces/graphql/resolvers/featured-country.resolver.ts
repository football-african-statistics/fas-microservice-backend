import { Resolver, Query, Args, Mutation, ID, ObjectType } from '@nestjs/graphql';
import { CommandBus, QueryBus } from '@nestjs/cqrs';
import { UseGuards } from '@nestjs/common';
import { JwtAuthGuard, RolesGuard, Roles, Paginated } from '@fas/shared';
import { FeaturedCountryType } from '@interfaces/graphql/types/featured-country.type';
import { FeaturedCountriesArgs } from '@interfaces/graphql/args/featured-countries.args';
import { GetFeaturedCountriesQuery } from '@application/queries/featured-country/get-featured-countries.query';
import { GetFeaturedCountryByIdQuery } from '@application/queries/featured-country/get-featured-country-by-id.query';
import { CreateFeaturedCountryCommand } from '@application/commands/featured-country/create-featured-country.command';
import { UpdateFeaturedCountryCommand } from '@application/commands/featured-country/update-featured-country.command';
import { DeleteFeaturedCountryCommand } from '@application/commands/featured-country/delete-featured-country.command';
import { CreateFeaturedCountryInput } from '@interfaces/graphql/inputs/featured-country/create-featured-country.input';
import { UpdateFeaturedCountryInput } from '@interfaces/graphql/inputs/featured-country/update-featured-country.input';

@ObjectType()
class FeaturedCountriesResponse extends Paginated(FeaturedCountryType) {}

@Resolver(() => FeaturedCountryType)
export class FeaturedCountryResolver {
  constructor(
    private readonly queryBus: QueryBus,
    private readonly commandBus: CommandBus,
  ) {}

  @Query(() => FeaturedCountriesResponse, {
    name: 'featuredCountries',
    description: 'List countries featured on the public home page.',
  })
  async getFeaturedCountries(@Args() args: FeaturedCountriesArgs) {
    return this.queryBus.execute(
      new GetFeaturedCountriesQuery(args.page, args.limit, Boolean(args.activeOnly)),
    );
  }

  @Query(() => FeaturedCountryType, {
    name: 'featuredCountry',
    nullable: true,
    description: 'Get a featured country by ID',
  })
  async getFeaturedCountry(@Args('id', { type: () => ID }) id: string) {
    return this.queryBus.execute(new GetFeaturedCountryByIdQuery(id));
  }

  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('SUPER_ADMIN')
  @Mutation(() => FeaturedCountryType, { name: 'featuredCountryCreate' })
  async featuredCountryCreate(@Args('input') input: CreateFeaturedCountryInput) {
    return this.commandBus.execute(new CreateFeaturedCountryCommand(input));
  }

  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('SUPER_ADMIN')
  @Mutation(() => FeaturedCountryType, { name: 'featuredCountryUpdate' })
  async featuredCountryUpdate(@Args('input') input: UpdateFeaturedCountryInput) {
    return this.commandBus.execute(new UpdateFeaturedCountryCommand(input));
  }

  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('SUPER_ADMIN')
  @Mutation(() => Boolean, { name: 'featuredCountryDelete' })
  async featuredCountryDelete(@Args('id', { type: () => ID }) id: string): Promise<boolean> {
    return this.commandBus.execute(new DeleteFeaturedCountryCommand(id));
  }
}
