import { DataSource } from 'typeorm';
import { FederationOrmEntity } from '../../postgres/entities/federation.orm-entity';
import { AssociationOrmEntity } from '../../postgres/entities/association.orm.entity';
import { CountryOrmEntity } from '../../postgres/entities/country.orm-entity';
import { federationsData } from '../data/federations.data';

export async function seedFederations(
  ds: DataSource,
  confederationId: string,
  associations: AssociationOrmEntity[],
  countries: CountryOrmEntity[],
) {
  const repo = ds.getRepository(FederationOrmEntity);
  const assocByCode = Object.fromEntries(associations.map((a) => [a.code, a.id]));
  // Map ISO3 countryCode from data to country UUID using isoCode (ISO2)
  // federationsData uses ISO3 (e.g. CMR), countries use ISO2 (e.g. CM)
  // We need a mapping: ISO3 → country.id
  const iso3toId = Object.fromEntries(countries.map((c) => [c.isoCode.toUpperCase(), c.id]));

  const results = await repo.save(
    repo.create(
      federationsData
        .filter((f) => iso3toId[f.countryCode] || true) // include all, countryId nullable
        .map((f) => ({
          name: f.name,
          code: f.code,
          confederationId,
          associationId: assocByCode[f.assocCode],
          countryId: iso3toId[f.countryCode] || undefined,
        })),
    ),
  );
  console.log(`  ✓ ${results.length} federations`);
  return results;
}
