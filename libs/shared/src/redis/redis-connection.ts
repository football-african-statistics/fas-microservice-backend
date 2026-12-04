import { ConfigService } from '@nestjs/config';

export interface RedisConnectionOptions {
  host: string;
  port: number;
  tls?: { rejectUnauthorized: boolean };
}

/**
 * Opciones de conexion a Redis compartidas por todos los clientes
 * (ioredis, BullMQ y pubsub).
 *
 * ElastiCache con encryption in-transit exige TLS. En local se conecta en
 * claro salvo que REDIS_TLS=true. rejectUnauthorized=false porque el CA
 * de ElastiCache no se valida en el contenedor.
 */
export function redisConnectionOptions(config: ConfigService): RedisConnectionOptions {
  const host = config.get<string>('REDIS_HOST', 'localhost');
  const port = config.get<number>('REDIS_PORT', 6379);

  if (String(config.get('REDIS_TLS', 'false')).toLowerCase() === 'true') {
    return { host, port, tls: { rejectUnauthorized: false } };
  }
  return { host, port };
}
