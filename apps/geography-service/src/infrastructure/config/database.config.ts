import { registerAs } from '@nestjs/config';

export default registerAs('database', () => ({
  postgres: {
    host: process.env.POSTGRES_HOST || 'localhost',
    port: parseInt(process.env.POSTGRES_PORT ?? '5432', 10),
    username: process.env.POSTGRES_USER || 'fas',
    password: process.env.POSTGRES_PASSWORD || 'fas',
    database: process.env.GEO_POSTGRES_DB || process.env.POSTGRES_DB || 'fas_geography',
  },
  mongo: {
    uri: process.env.MONGO_URI || 'mongodb://localhost:27017/fas_reads',
  },
  redis: {
    host: process.env.REDIS_HOST || 'localhost',
    port: parseInt(process.env.REDIS_PORT ?? '6379', 10),
  },
}));
