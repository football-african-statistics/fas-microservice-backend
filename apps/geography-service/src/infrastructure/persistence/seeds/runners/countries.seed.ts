import { DataSource } from 'typeorm';
import { CountryOrmEntity } from '../../postgres/entities/country.orm-entity';
import { countriesData } from '../data/countries.data';

export async function seedCountries(ds: DataSource, continentId: string) {
  const repo = ds.getRepository(CountryOrmEntity);
  const results = await repo.save(repo.create(countriesData.map((c) => ({ ...c, continentId }))));
  console.log(`  ✓ ${results.length} countries`);
  return results;
}
