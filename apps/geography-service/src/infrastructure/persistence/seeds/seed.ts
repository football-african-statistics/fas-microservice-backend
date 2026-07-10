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

  // Build association lookup by code
  const assocByCode = Object.fromEntries(associations.map((a) => [a.code, a.id]));

  const federationsData = [
    // UNAF (North Africa)
    {
      name: 'Federation Algerienne de Football',
      code: 'FAF',
      countryCode: 'DZA',
      assocCode: 'UNAF',
    },
    { name: 'Egyptian Football Association', code: 'EFA', countryCode: 'EGY', assocCode: 'UNAF' },
    { name: 'Libyan Football Federation', code: 'LFF', countryCode: 'LBY', assocCode: 'UNAF' },
    {
      name: 'Fédération Royale Marocaine de Football',
      code: 'FRMF',
      countryCode: 'MAR',
      assocCode: 'UNAF',
    },
    {
      name: 'Fédération Tunisienne de Football',
      code: 'FTF',
      countryCode: 'TUN',
      assocCode: 'UNAF',
    },
    // WAFU A (West Africa Zone A)
    {
      name: 'Fédération Cap-Verdienne de Football',
      code: 'FCF',
      countryCode: 'CPV',
      assocCode: 'WAFU A',
    },
    { name: 'Gambia Football Federation', code: 'GFF', countryCode: 'GMB', assocCode: 'WAFU A' },
    {
      name: 'Fédération Guinéenne de Football',
      code: 'FGF',
      countryCode: 'GIN',
      assocCode: 'WAFU A',
    },
    {
      name: 'Federação de Futebol da Guiné-Bissau',
      code: 'FFGB',
      countryCode: 'GNB',
      assocCode: 'WAFU A',
    },
    { name: 'Liberia Football Association', code: 'LFA', countryCode: 'LBR', assocCode: 'WAFU A' },
    {
      name: 'Fédération Malienne de Football',
      code: 'FEMAFOOT',
      countryCode: 'MLI',
      assocCode: 'WAFU A',
    },
    {
      name: 'Fédération de Football de la Mauritanie',
      code: 'FFRIM',
      countryCode: 'MRT',
      assocCode: 'WAFU A',
    },
    {
      name: 'Fédération Sénégalaise de Football',
      code: 'FSF',
      countryCode: 'SEN',
      assocCode: 'WAFU A',
    },
    {
      name: 'Sierra Leone Football Association',
      code: 'SLFA',
      countryCode: 'SLE',
      assocCode: 'WAFU A',
    },
    // WAFU B (West Africa Zone B)
    {
      name: 'Fédération Béninoise de Football',
      code: 'FBF',
      countryCode: 'BEN',
      assocCode: 'WAFU B',
    },
    {
      name: 'Fédération Burkinabè de Football',
      code: 'FBF-BF',
      countryCode: 'BFA',
      assocCode: 'WAFU B',
    },
    {
      name: 'Fédération Ivoirienne de Football',
      code: 'FIF',
      countryCode: 'CIV',
      assocCode: 'WAFU B',
    },
    { name: 'Ghana Football Association', code: 'GFA', countryCode: 'GHA', assocCode: 'WAFU B' },
    {
      name: 'Fédération Nigérienne de Football',
      code: 'FENIFOOT',
      countryCode: 'NER',
      assocCode: 'WAFU B',
    },
    { name: 'Nigeria Football Federation', code: 'NFF', countryCode: 'NGA', assocCode: 'WAFU B' },
    {
      name: 'Fédération Togolaise de Football',
      code: 'FTF-TG',
      countryCode: 'TGO',
      assocCode: 'WAFU B',
    },
    // UNIFFAC (Central Africa)
    {
      name: 'Fédération Camerounaise de Football',
      code: 'FECAFOOT',
      countryCode: 'CMR',
      assocCode: 'UNIFFAC',
    },
    {
      name: 'Fédération Centrafricaine de Football',
      code: 'FCF-CF',
      countryCode: 'CAF',
      assocCode: 'UNIFFAC',
    },
    {
      name: 'Fédération Tchadienne de Football',
      code: 'FTF-TD',
      countryCode: 'TCD',
      assocCode: 'UNIFFAC',
    },
    {
      name: 'Fédération Congolaise de Football Association',
      code: 'FECOFOOT',
      countryCode: 'COG',
      assocCode: 'UNIFFAC',
    },
    {
      name: 'Fédération Congolaise de Football',
      code: 'FECOFA',
      countryCode: 'COD',
      assocCode: 'UNIFFAC',
    },
    {
      name: 'Federación Ecuatoguineana de Fútbol',
      code: 'FEGUIFUT',
      countryCode: 'GNQ',
      assocCode: 'UNIFFAC',
    },
    {
      name: 'Fédération Gabonaise de Football',
      code: 'FEGAFOOT',
      countryCode: 'GAB',
      assocCode: 'UNIFFAC',
    },
    {
      name: 'São Tomé and Príncipe Football Federation',
      code: 'FSF-ST',
      countryCode: 'STP',
      assocCode: 'UNIFFAC',
    },
    // CECAFA (East & Central Africa)
    {
      name: 'Fédération Burundaise de Football',
      code: 'FFB',
      countryCode: 'BDI',
      assocCode: 'CECAFA',
    },
    {
      name: 'Fédération Djiboutienne de Football',
      code: 'FDF',
      countryCode: 'DJI',
      assocCode: 'CECAFA',
    },
    {
      name: 'Eritrean National Football Federation',
      code: 'ENFF',
      countryCode: 'ERI',
      assocCode: 'CECAFA',
    },
    { name: 'Ethiopian Football Federation', code: 'EFF', countryCode: 'ETH', assocCode: 'CECAFA' },
    { name: 'Football Kenya Federation', code: 'FKF', countryCode: 'KEN', assocCode: 'CECAFA' },
    {
      name: 'Fédération Rwandaise de Football',
      code: 'FERWAFA',
      countryCode: 'RWA',
      assocCode: 'CECAFA',
    },
    { name: 'Somali Football Federation', code: 'SFF', countryCode: 'SOM', assocCode: 'CECAFA' },
    {
      name: 'South Sudan Football Association',
      code: 'SSFA',
      countryCode: 'SSD',
      assocCode: 'CECAFA',
    },
    { name: 'Sudan Football Association', code: 'SFA', countryCode: 'SDN', assocCode: 'CECAFA' },
    { name: 'Tanzania Football Federation', code: 'TFF', countryCode: 'TZA', assocCode: 'CECAFA' },
    {
      name: 'Federation of Uganda Football Associations',
      code: 'FUFA',
      countryCode: 'UGA',
      assocCode: 'CECAFA',
    },
    // COSAFA (Southern Africa)
    { name: 'Angola Football Federation', code: 'FAF-AO', countryCode: 'AGO', assocCode: 'COSAFA' },
    {
      name: 'Botswana Football Association',
      code: 'BFA-BW',
      countryCode: 'BWA',
      assocCode: 'COSAFA',
    },
    {
      name: 'Fédération Comorienne de Football',
      code: 'FFC',
      countryCode: 'COM',
      assocCode: 'COSAFA',
    },
    {
      name: 'Football Federation of eSwatini',
      code: 'EFA-SZ',
      countryCode: 'SWZ',
      assocCode: 'COSAFA',
    },
    { name: 'Lesotho Football Association', code: 'LEFA', countryCode: 'LSO', assocCode: 'COSAFA' },
    {
      name: 'Fédération de Football de Madagascar',
      code: 'FMF',
      countryCode: 'MDG',
      assocCode: 'COSAFA',
    },
    {
      name: 'Football Association of Malawi',
      code: 'FAM',
      countryCode: 'MWI',
      assocCode: 'COSAFA',
    },
    {
      name: 'Mauritius Football Association',
      code: 'MFA',
      countryCode: 'MUS',
      assocCode: 'COSAFA',
    },
    {
      name: 'Federação Moçambicana de Futebol',
      code: 'FMF-MZ',
      countryCode: 'MOZ',
      assocCode: 'COSAFA',
    },
    { name: 'Namibia Football Association', code: 'NFA', countryCode: 'NAM', assocCode: 'COSAFA' },
    {
      name: 'Seychelles Football Federation',
      code: 'SFF-SC',
      countryCode: 'SYC',
      assocCode: 'COSAFA',
    },
    {
      name: 'South African Football Association',
      code: 'SAFA',
      countryCode: 'ZAF',
      assocCode: 'COSAFA',
    },
    {
      name: 'Football Association of Zambia',
      code: 'FAZ',
      countryCode: 'ZMB',
      assocCode: 'COSAFA',
    },
    {
      name: 'Zimbabwe Football Association',
      code: 'ZIFA',
      countryCode: 'ZWE',
      assocCode: 'COSAFA',
    },
  ];

  const federations = await federationRepo.save(
    federationRepo.create(
      federationsData.map((f) => ({
        name: f.name,
        code: f.code,
        countryCode: f.countryCode,
        confederationId: caf.id,
        associationId: assocByCode[f.assocCode],
      })),
    ),
  );
  console.log(`  ✓ ${federations.length} federations`);

  console.log('✅ Seed completed!');
  await connectionSource.destroy();
}

seed().catch((err) => {
  console.error('❌ Seed failed:', err);
  process.exit(1);
});
