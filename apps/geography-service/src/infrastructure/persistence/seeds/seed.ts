import 'dotenv/config';
import { connectionSource } from '../../config/typeorm.config';
import { seedContinents } from './runners/continents.seed';
import { seedConfederations } from './runners/confederations.seed';
import { seedAssociations } from './runners/associations.seed';
import { seedCountries } from './runners/countries.seed';
import { seedFederations } from './runners/federations.seed';
import { seedCities } from './runners/cities.seed';
import { seedStadiums } from './runners/stadiums.seed';

async function seed() {
  await connectionSource.initialize();
  await connectionSource.dropDatabase();
  await connectionSource.synchronize();
  console.log('🌱 Seeding geography database...\n');

  // 1. Continents (no deps)
  const continents = await seedContinents(connectionSource);
  const africa = continents.find((c) => c.code === 'AF')!;

  // 2. Confederations (no deps)
  const confederations = await seedConfederations(connectionSource);
  const caf = confederations.find((c) => c.acronym === 'CAF')!;

  // 3. Associations (depends on: confederation)
  const associations = await seedAssociations(connectionSource, caf.id);

  // 4. Countries (depends on: continent)
  const countries = await seedCountries(connectionSource, africa.id);

  // 5. Federations (depends on: confederation, associations, countries)
  await seedFederations(connectionSource, caf.id, associations, countries);

  // 6. Cities (depends on: countries)
  const cities = await seedCities(connectionSource, countries);

  // 7. Stadiums (depends on: cities)
  await seedStadiums(connectionSource, cities);

  console.log('\n✅ Seed completed!');
  await connectionSource.destroy();
}

seed().catch((err) => {
  console.error('❌ Seed failed:', err);
  process.exit(1);
});
