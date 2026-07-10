import 'dotenv/config';

import { AssociationOrmEntity } from '@infrastructure/persistence/postgres/entities/association.orm.entity';
import { connectionSource } from '@infrastructure/config/typeorm.config';
import { ContinentOrmEntity } from '@infrastructure/persistence/postgres/entities/continent.orm-entity';
import { CountryOrmEntity } from '@infrastructure/persistence/postgres/entities/country.orm-entity';
import { ConfederationOrmEntity } from '@infrastructure/persistence/postgres/entities/confederation.orm-entity';
import { FederationOrmEntity } from '@infrastructure/persistence/postgres/entities/federation.orm-entity';

async function seed() {
  await connectionSource.initialize();
  await connectionSource.dropDatabase();
  await connectionSource.synchronize();
  console.log('🌱 Seeding geography database...');

  const continentRepo = connectionSource.getRepository(ContinentOrmEntity);
  const countryRepo = connectionSource.getRepository(CountryOrmEntity);
  const confederationRepo = connectionSource.getRepository(ConfederationOrmEntity);
  const associationRepo = connectionSource.getRepository(AssociationOrmEntity);
  const federationRepo = connectionSource.getRepository(FederationOrmEntity);

  const continents = await continentRepo.save(
    continentRepo.create([{ name: 'Africa', code: 'AF' }]),
  );
  console.log(`  ✓ ${continents.length} continents`);

  const africa = continents.find((c) => c.code === 'AF')!;

  const confederations = await confederationRepo.save(
    confederationRepo.create([{ name: 'Confédération Africaine de Football', acronym: 'CAF' }]),
  );
  console.log(`  ✓ ${confederations.length} confederations`);

  const confederation = confederations.find((c) => c.acronym === 'CAF')!;

  const associations = await associationRepo.save(
    associationRepo.create([
      {
        name: 'Union of North African Football',
        confederation: {
          id: confederation.id,
        },
        confederationId: confederation.id,
        code: 'UNAF',
      },
      {
        name: 'West African Football Union - Zone A',
        confederation: {
          id: confederation.id,
        },
        confederationId: confederation.id,
        code: 'WAFU A',
      },
      {
        name: 'West African Football Union - Zone B',
        confederation: {
          id: confederation.id,
        },
        confederationId: confederation.id,
        code: 'WAFU B',
      },
      {
        name: 'Union of Central African Football Associations',
        confederation: {
          id: confederation.id,
        },
        confederationId: confederation.id,
        code: 'UNIFFAC',
      },
      {
        name: 'Council of East and Central Africa Football Associations',
        confederation: {
          id: confederation.id,
        },
        confederationId: confederation.id,
        code: 'CECAFA',
      },
      {
        name: 'Council of Southern Africa Football Associations',
        confederation: {
          id: confederation.id,
        },
        confederationId: confederation.id,
        code: 'COSAFA',
      },
    ]),
  );
  console.log(`  ✓ ${confederations.length} associations`);

  const caf = confederations.find((c) => c.acronym === 'CAF')!;

  const countriesData = [
    { name: 'Algeria', isoCode: 'DZ', cafMember: true },
    { name: 'Angola', isoCode: 'AO', cafMember: true },
    { name: 'Benin', isoCode: 'BJ', cafMember: true },
    { name: 'Botswana', isoCode: 'BW', cafMember: true },
    { name: 'Burkina Faso', isoCode: 'BF', cafMember: true },
    { name: 'Burundi', isoCode: 'BI', cafMember: true },
    { name: 'Cameroon', isoCode: 'CM', cafMember: true },
    { name: 'Cape Verde', isoCode: 'CV', cafMember: true },
    { name: 'Central African Republic', isoCode: 'CF', cafMember: true },
    { name: 'Chad', isoCode: 'TD', cafMember: true },
    { name: 'Comoros', isoCode: 'KM', cafMember: true },
    { name: 'Congo', isoCode: 'CG', cafMember: true },
    { name: 'DR Congo', isoCode: 'CD', cafMember: true },
    { name: "Côte d'Ivoire", isoCode: 'CI', cafMember: true },
    { name: 'Djibouti', isoCode: 'DJ', cafMember: true },
    { name: 'Egypt', isoCode: 'EG', cafMember: true },
    { name: 'Equatorial Guinea', isoCode: 'GQ', cafMember: true },
    { name: 'Eritrea', isoCode: 'ER', cafMember: true },
    { name: 'Eswatini', isoCode: 'SZ', cafMember: true },
    { name: 'Ethiopia', isoCode: 'ET', cafMember: true },
    { name: 'Gabon', isoCode: 'GA', cafMember: true },
    { name: 'Gambia', isoCode: 'GM', cafMember: true },
    { name: 'Ghana', isoCode: 'GH', cafMember: true },
    { name: 'Guinea', isoCode: 'GN', cafMember: true },
    { name: 'Guinea-Bissau', isoCode: 'GW', cafMember: true },
    { name: 'Kenya', isoCode: 'KE', cafMember: true },
    { name: 'Lesotho', isoCode: 'LS', cafMember: true },
    { name: 'Liberia', isoCode: 'LR', cafMember: true },
    { name: 'Libya', isoCode: 'LY', cafMember: true },
    { name: 'Madagascar', isoCode: 'MG', cafMember: true },
    { name: 'Malawi', isoCode: 'MW', cafMember: true },
    { name: 'Mali', isoCode: 'ML', cafMember: true },
    { name: 'Mauritania', isoCode: 'MR', cafMember: true },
    { name: 'Mauritius', isoCode: 'MU', cafMember: true },
    { name: 'Morocco', isoCode: 'MA', cafMember: true },
    { name: 'Mozambique', isoCode: 'MZ', cafMember: true },
    { name: 'Namibia', isoCode: 'NA', cafMember: true },
    { name: 'Niger', isoCode: 'NE', cafMember: true },
    { name: 'Nigeria', isoCode: 'NG', cafMember: true },
    { name: 'Rwanda', isoCode: 'RW', cafMember: true },
    { name: 'São Tomé and Príncipe', isoCode: 'ST', cafMember: true },
    { name: 'Senegal', isoCode: 'SN', cafMember: true },
    { name: 'Seychelles', isoCode: 'SC', cafMember: true },
    { name: 'Sierra Leone', isoCode: 'SL', cafMember: true },
    { name: 'Somalia', isoCode: 'SO', cafMember: true },
    { name: 'South Africa', isoCode: 'ZA', cafMember: true },
    { name: 'South Sudan', isoCode: 'SS', cafMember: true },
    { name: 'Sudan', isoCode: 'SD', cafMember: true },
    { name: 'Tanzania', isoCode: 'TZ', cafMember: true },
    { name: 'Togo', isoCode: 'TG', cafMember: true },
    { name: 'Tunisia', isoCode: 'TN', cafMember: true },
    { name: 'Uganda', isoCode: 'UG', cafMember: true },
    { name: 'Zambia', isoCode: 'ZM', cafMember: true },
    { name: 'Zimbabwe', isoCode: 'ZW', cafMember: true },
  ];

  const countries = await countryRepo.save(
    countryRepo.create(countriesData.map((c) => ({ ...c, continentId: africa.id }))),
  );
  console.log(`  ✓ ${countries.length} countries`);

  const federationsData: { name: string; countryCode: string }[] = [
    { name: 'Fédération Algérienne de Football', countryCode: 'DZA' },
    { name: 'Angola Football Federation', countryCode: 'AGO' },
    { name: 'Fédération Béninoise de Football', countryCode: 'BEN' },
    { name: 'Botswana Football Association', countryCode: 'BWA' },
    { name: 'Fédération Burkinabè de Football', countryCode: 'BFA' },
    { name: 'Fédération Burundaise de Football', countryCode: 'BDI' },
    { name: 'Fédération Camerounaise de Football', countryCode: 'CMR' },
    { name: 'Fédération Cap-Verdienne de Football', countryCode: 'CPV' },
    { name: 'Fédération Centrafricaine de Football', countryCode: 'CAF' },
    { name: 'Fédération Tchadienne de Football', countryCode: 'TCD' },
    { name: 'Fédération Comorienne de Football', countryCode: 'COM' },
    { name: 'Fédération Congolaise de Football Association', countryCode: 'COG' },
    { name: 'Fédération Congolaise de Football', countryCode: 'COD' },
    { name: 'Fédération Ivoirienne de Football', countryCode: 'CIV' },
    { name: 'Fédération Djiboutienne de Football', countryCode: 'DJI' },
    { name: 'Egyptian Football Association', countryCode: 'EGY' },
    { name: 'Federación Ecuatoguineana de Fútbol', countryCode: 'GNQ' },
    { name: 'Eritrean National Football Federation', countryCode: 'ERI' },
    { name: 'Football Federation of eSwatini', countryCode: 'SWZ' },
    { name: 'Ethiopian Football Federation', countryCode: 'ETH' },
    { name: 'Fédération Gabonaise de Football', countryCode: 'GAB' },
    { name: 'Gambia Football Federation', countryCode: 'GMB' },
    { name: 'Ghana Football Association', countryCode: 'GHA' },
    { name: 'Fédération Guinéenne de Football', countryCode: 'GIN' },
    { name: 'Federação de Futebol da Guiné-Bissau', countryCode: 'GNB' },
    { name: 'Football Kenya Federation', countryCode: 'KEN' },
    { name: 'Lesotho Football Association', countryCode: 'LSO' },
    { name: 'Liberia Football Association', countryCode: 'LBR' },
    { name: 'Libyan Football Federation', countryCode: 'LBY' },
    { name: 'Fédération de Football de Madagascar', countryCode: 'MDG' },
    { name: 'Football Association of Malawi', countryCode: 'MWI' },
    { name: 'Fédération Malienne de Football', countryCode: 'MLI' },
    { name: 'Fédération de Football de la Mauritanie', countryCode: 'MRT' },
    { name: 'Mauritius Football Association', countryCode: 'MUS' },
    { name: 'Fédération Royale Marocaine de Football', countryCode: 'MAR' },
    { name: 'Federação Moçambicana de Futebol', countryCode: 'MOZ' },
    { name: 'Namibia Football Association', countryCode: 'NAM' },
    { name: 'Fédération Nigérienne de Football', countryCode: 'NER' },
    { name: 'Nigeria Football Federation', countryCode: 'NGA' },
    { name: 'Fédération Rwandaise de Football', countryCode: 'RWA' },
    { name: 'São Tomé and Príncipe Football Federation', countryCode: 'STP' },
    { name: 'Fédération Sénégalaise de Football', countryCode: 'SEN' },
    { name: 'Seychelles Football Federation', countryCode: 'SYC' },
    { name: 'Sierra Leone Football Association', countryCode: 'SLE' },
    { name: 'Somali Football Federation', countryCode: 'SOM' },
    { name: 'South African Football Association', countryCode: 'ZAF' },
    { name: 'South Sudan Football Association', countryCode: 'SSD' },
    { name: 'Sudan Football Association', countryCode: 'SDN' },
    { name: 'Tanzania Football Federation', countryCode: 'TZA' },
    { name: 'Fédération Togolaise de Football', countryCode: 'TGO' },
    { name: 'Fédération Tunisienne de Football', countryCode: 'TUN' },
    { name: 'Federation of Uganda Football Associations', countryCode: 'UGA' },
    { name: 'Football Association of Zambia', countryCode: 'ZMB' },
    { name: 'Zimbabwe Football Association', countryCode: 'ZWE' },
  ];

  const federations = await federationRepo.save(
    federationRepo.create(federationsData.map((f) => ({ ...f, confederationId: caf.id }))),
  );
  console.log(`  ✓ ${federations.length} federations`);

  console.log('✅ Seed completed!');
  await connectionSource.destroy();
}

seed().catch((err) => {
  console.error('❌ Seed failed:', err);
  process.exit(1);
});
