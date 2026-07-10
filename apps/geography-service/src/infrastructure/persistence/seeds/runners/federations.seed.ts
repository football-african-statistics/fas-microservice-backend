import { DataSource } from 'typeorm';
import { FederationOrmEntity } from '../../postgres/entities/federation.orm-entity';
import { AssociationOrmEntity } from '../../postgres/entities/association.orm.entity';
import { federationsData } from '../data/federations.data';

export async function seedFederations(
  ds: DataSource,
  confederationId: string,
  associations: AssociationOrmEntity[],
) {
  const repo = ds.getRepository(FederationOrmEntity);
  const assocByCode = Object.fromEntries(associations.map((a) => [a.code, a.id]));

  const results = await repo.save(
    repo.create(
      federationsData.map((f) => ({
        name: f.name,
        code: f.code,
        countryCode: f.countryCode,
        confederationId,
        associationId: assocByCode[f.assocCode],
      })),
    ),
  );
  console.log(`  ✓ ${results.length} federations`);
  return results;
}
