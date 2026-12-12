import { Test } from '@nestjs/testing';
import { GraphQLSchemaBuilderModule, GraphQLSchemaFactory } from '@nestjs/graphql';
import { printSchema } from 'graphql';
import { Resolvers } from '@interfaces/graphql/resolvers';

describe('FeaturedCountry GraphQL schema', () => {
  it('exposes the featured countries query and mutations', async () => {
    const moduleRef = await Test.createTestingModule({
      imports: [GraphQLSchemaBuilderModule],
    }).compile();
    const factory = moduleRef.get(GraphQLSchemaFactory);
    const schema = await factory.create(Resolvers);
    const sdl = printSchema(schema);

    expect(sdl).toContain('type FeaturedCountryType');
    expect(sdl).toContain('featuredCountries(');
    expect(sdl).toContain('featuredCountryCreate(');
    expect(sdl).toContain('featuredCountryUpdate(');
    expect(sdl).toContain('featuredCountryDelete(');
    expect(sdl).toContain('input CreateFeaturedCountryInput');
    expect(sdl).toContain('input UpdateFeaturedCountryInput');
  });
});
