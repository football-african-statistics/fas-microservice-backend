import { Global, Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { RedisPubSub } from 'graphql-redis-subscriptions';

export const PUB_SUB = 'PUB_SUB';

@Global()
@Module({
  imports: [ConfigModule],
  providers: [
    {
      provide: PUB_SUB,
      inject: [ConfigService],
      useFactory: (configService: ConfigService) => {
        const host = configService.get<string>('REDIS_HOST', 'localhost');
        const port = configService.get<number>('REDIS_PORT', 6379);

        const connection: any = {
          host,
          port,
          maxRetriesPerRequest: null,
        };

        if (host !== 'localhost' && host !== '127.0.0.1' && host !== '0.0.0.0') {
          connection.tls = { rejectUnauthorized: false };
        }

        return new RedisPubSub({ connection });
      },
    },
  ],
  exports: [PUB_SUB],
})
export class PubsubModule {}
