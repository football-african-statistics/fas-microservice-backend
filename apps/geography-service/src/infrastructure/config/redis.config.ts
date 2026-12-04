import { BullModuleOptions, SharedBullAsyncConfiguration } from '@nestjs/bull';
import { ConfigService } from '@nestjs/config';

export const bullAsyncConfig: SharedBullAsyncConfiguration = {
  inject: [ConfigService],
  useFactory: (config: ConfigService): BullModuleOptions => ({
    redis: {
      host: config.get<string>('REDIS_HOST', 'localhost'),
      port: config.get<number>('REDIS_PORT', 6379),
    },
  }),
};
