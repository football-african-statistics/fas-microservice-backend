import { DataSource } from 'typeorm';
import { StadiumOrmEntity } from '../../postgres/entities/stadium.orm-entity';
import { CityOrmEntity } from '../../postgres/entities/city.orm-entity';
import { stadiumsData } from '../data/stadiums.data';

export async function seedStadiums(ds: DataSource, cities: CityOrmEntity[]) {
  const repo = ds.getRepository(StadiumOrmEntity);
  const cityByName = Object.fromEntries(cities.map((c) => [c.name, c.id]));

  const results = await repo.save(
    repo.create(
      stadiumsData
        .filter((s) => cityByName[s.cityName])
        .map((s) => ({
          name: s.name,
          cityId: cityByName[s.cityName],
          capacity: s.capacity,
          latitude: s.latitude,
          longitude: s.longitude,
        })),
    ),
  );
  console.log(`  ✓ ${results.length} stadiums`);
  return results;
}
