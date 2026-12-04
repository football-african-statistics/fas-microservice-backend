import { DataSource } from 'typeorm';
import { ContinentOrmEntity } from '../../postgres/entities/continent.orm-entity';
import { continentsData } from '../data/continents.data';

export async function seedContinents(ds: DataSource) {
  const repo = ds.getRepository(ContinentOrmEntity);
  const results = await repo.save(repo.create(continentsData));
  console.log(`  ✓ ${results.length} continents`);
  return results;
}
