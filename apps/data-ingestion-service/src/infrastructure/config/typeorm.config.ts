import { ConfigService } from '@nestjs/config';
import { TypeOrmModuleAsyncOptions } from '@nestjs/typeorm';
import { config as dotenvConfig } from 'dotenv';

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
  }),
};
