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
  // federationsData usa ISO3 (CMR); countries.isoCode es ISO2 (CM).
  const iso3ToIso2: Record<string, string> = {
    DZA: 'DZ',
    AGO: 'AO',
    BEN: 'BJ',
    BWA: 'BW',
    BFA: 'BF',
    BDI: 'BI',
    CMR: 'CM',
    CPV: 'CV',
    CAF: 'CF',
    TCD: 'TD',
    COM: 'KM',
    COG: 'CG',
    COD: 'CD',
    CIV: 'CI',
    DJI: 'DJ',
    EGY: 'EG',
    GNQ: 'GQ',
    ERI: 'ER',
    SWZ: 'SZ',
    ETH: 'ET',
    GAB: 'GA',
    GMB: 'GM',
    GHA: 'GH',
    GIN: 'GN',
    GNB: 'GW',
    KEN: 'KE',
    LSO: 'LS',
    LBR: 'LR',
    LBY: 'LY',
    MDG: 'MG',
    MWI: 'MW',
    MLI: 'ML',
    MRT: 'MR',
    MUS: 'MU',
    MAR: 'MA',
    MOZ: 'MZ',
    NAM: 'NA',
    NER: 'NE',
    NGA: 'NG',
    RWA: 'RW',
    STP: 'ST',
    SEN: 'SN',
    SYC: 'SC',
    SLE: 'SL',
    SOM: 'SO',
    ZAF: 'ZA',
    SSD: 'SS',
    SDN: 'SD',
    TZA: 'TZ',
    TGO: 'TG',
    TUN: 'TN',
    UGA: 'UG',
    ZMB: 'ZM',
    ZWE: 'ZW',
  };
  const iso2toId = Object.fromEntries(countries.map((c) => [c.isoCode.toUpperCase(), c.id]));

  const results = await repo.save(
    repo.create(
      federationsData
        .filter((f) => iso2toId[iso3ToIso2[f.countryCode]])
        .map((f) => ({
          name: f.name,
          code: f.code,
          confederationId,
          associationId: assocByCode[f.assocCode],
          countryId: iso2toId[iso3ToIso2[f.countryCode]],
        })),
    ),
  );
  if (results.length !== federationsData.length) {
    console.warn(
      `  ⚠ federations: ${results.length}/${federationsData.length} (faltan países en el seed)`,
    );
  }
  console.log(`  ✓ ${results.length} federations`);
  return results;
}
