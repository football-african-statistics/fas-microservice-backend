import { DataSource } from 'typeorm';
import { AssociationOrmEntity } from '../../postgres/entities/association.orm.entity';
import { associationsData } from '../data/associations.data';

export async function seedAssociations(ds: DataSource, confederationId: string) {
  const repo = ds.getRepository(AssociationOrmEntity);
  const results = await repo.save(
    repo.create(associationsData.map((a) => ({ ...a, confederationId }))),
  );
  console.log(`  ✓ ${results.length} associations`);
  return results;
}
