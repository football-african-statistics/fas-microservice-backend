import { ConfigService } from '@nestjs/config';
import { TypeOrmModuleAsyncOptions } from '@nestjs/typeorm';
import { config as dotenvConfig } from 'dotenv';
import { join } from 'path';

dotenvConfig({ path: '.env' });

const postgresConfig = {
  type: 'postgres' as const,
  host: process.env.POSTGRES_HOST || 'localhost',
  port: parseInt(process.env.POSTGRES_PORT ?? '5432', 10),
  username: process.env.POSTGRES_USER || 'fas',
  password: process.env.POSTGRES_PASSWORD || 'fas',
  database: process.env.DATA_INGESTION_POSTGRES_DB || 'fas_ingestion',
  ssl: process.env.POSTGRES_SSL === 'true' ? { rejectUnauthorized: false } : false,
};

export const typeOrmAsyncConfig: TypeOrmModuleAsyncOptions = {
  inject: [ConfigService],
  useFactory: () => ({
    ...postgresConfig,
    autoLoadEntities: true,
    synchronize: process.env.NODE_ENV === 'development',
    // Production applies the FAILED enum migration and any future schema
    // changes explicitly; development keeps the existing synchronize flow.
    migrationsRun: process.env.NODE_ENV === 'production',
    // Las migraciones de enums usan ALTER TYPE ... ADD VALUE, que no puede
    // ejecutarse dentro de una transacción global.
    migrationsTransactionMode: 'none',
    migrations: [join(__dirname, '..', 'persistence', 'migrations', '*.{ts,js}')],
  }),
};
