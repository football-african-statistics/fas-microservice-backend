import { GeographyScopeResolver } from './geography-scope.resolver';
import { CountryOrmEntity } from '../persistence/postgres/entities/country.orm-entity';
import { FeaturedCountryOrmEntity } from '../persistence/postgres/entities/featured-country.orm-entity';

describe('GeographyScopeResolver', () => {
  const countries = {
    'country-cm': { id: 'country-cm', isoCode: 'CM' },
    'country-ng': { id: 'country-ng', isoCode: 'NG' },
  };
  const featured = { id: 'featured-1', countryId: 'country-cm' };
  const dataSource = {
    getRepository: jest.fn((entity: any) => ({
      findOne: jest.fn(async ({ where: { id } }: any) => {
        if (entity === CountryOrmEntity) return (countries as any)[id] ?? null;
        if (entity === FeaturedCountryOrmEntity) return id === 'featured-1' ? featured : null;
        return null;
      }),
    })),
  };
  const resolver = new GeographyScopeResolver(dataSource as any, { register: jest.fn() } as any);

  it('requires source and destination country when moving a featured country', async () => {
    const scope = await resolver.resolve('featuredCountryUpdate', {
      input: { id: 'featured-1', countryId: 'country-ng' },
    });
    expect(scope).toMatchObject({ countryCode: 'CM' });
    expect(scope?.additional).toEqual([expect.objectContaining({ countryCode: 'NG' })]);
  });

  it('does not support country creation as a scoped resource', () => {
    expect(resolver.supports('countryCreate')).toBe(false);
  });
});
