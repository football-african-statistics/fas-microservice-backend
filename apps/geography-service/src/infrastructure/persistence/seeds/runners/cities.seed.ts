import { DataSource } from 'typeorm';
import { CityOrmEntity } from '../../postgres/entities/city.orm-entity';
import { CountryOrmEntity } from '../../postgres/entities/country.orm-entity';
import { citiesData } from '../data/cities.data';

export async function seedCities(ds: DataSource, countries: CountryOrmEntity[]) {
  const repo = ds.getRepository(CityOrmEntity);
  const countryByIso = Object.fromEntries(countries.map((c) => [c.isoCode, c.id]));

  const results = await repo.save(
    repo.create(
      citiesData
        .filter((c) => countryByIso[c.countryIso])
        .map((c) => ({
          name: c.name,
          countryId: countryByIso[c.countryIso],
        })),
    ),
  );
  console.log(`  ✓ ${results.length} cities`);
  return results;
}
