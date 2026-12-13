import { ConfigService } from '@nestjs/config';
import { TypeOrmModuleAsyncOptions } from '@nestjs/typeorm';
import { DataSource, DataSourceOptions } from 'typeorm';
import { join } from 'path';
import { config as dotenvConfig } from 'dotenv';
import { ContinentOrmEntity } from '../persistence/postgres/entities/continent.orm-entity';
import { CountryOrmEntity } from '../persistence/postgres/entities/country.orm-entity';
import { ConfederationOrmEntity } from '../persistence/postgres/entities/confederation.orm-entity';
import { FederationOrmEntity } from '../persistence/postgres/entities/federation.orm-entity';
import { AssociationOrmEntity } from '../persistence/postgres/entities/association.orm.entity';
import { CityOrmEntity } from '../persistence/postgres/entities/city.orm-entity';
import { StadiumOrmEntity } from '../persistence/postgres/entities/stadium.orm-entity';

dotenvConfig({ path: '.env' });

const postgresConfig = {
  type: 'postgres' as const,
  host: process.env.POSTGRES_HOST || 'localhost',
  port: parseInt(process.env.POSTGRES_PORT ?? '5432', 10),
  username: process.env.POSTGRES_USER || 'fas',
  password: process.env.POSTGRES_PASSWORD || 'fas',
  database: process.env.GEO_POSTGRES_DB || process.env.POSTGRES_DB || 'fas_geography',
  ssl: process.env.POSTGRES_SSL === 'true' ? { rejectUnauthorized: false } : false,
};

export const typeOrmAsyncConfig: TypeOrmModuleAsyncOptions = {
  inject: [ConfigService],
  useFactory: () => ({
    ...postgresConfig,
    autoLoadEntities: true,
    synchronize: process.env.NODE_ENV === 'development',
    migrationsRun: process.env.NODE_ENV === 'production',
    migrations: [join(__dirname, '..', 'persistence', 'migrations', '*.{ts,js}')],
  }),
};

export const connectionSource = new DataSource({
  ...postgresConfig,
  entities: [
    ContinentOrmEntity,
    CountryOrmEntity,
    ConfederationOrmEntity,
    FederationOrmEntity,
    AssociationOrmEntity,
    CityOrmEntity,
    StadiumOrmEntity,
  ],
  migrations: ['src/infrastructure/persistence/migrations/*.ts'],
} as DataSourceOptions);
