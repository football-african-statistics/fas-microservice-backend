import { DataSource } from 'typeorm';
import { ConfederationOrmEntity } from '../../postgres/entities/confederation.orm-entity';
import { confederationsData } from '../data/confederations.data';

export async function seedConfederations(ds: DataSource) {
  const repo = ds.getRepository(ConfederationOrmEntity);
  const results = await repo.save(repo.create(confederationsData));
  console.log(`  ✓ ${results.length} confederations`);
  return results;
}
