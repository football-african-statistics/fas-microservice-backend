import { BullModuleOptions, SharedBullAsyncConfiguration } from '@nestjs/bull';
import { ConfigService } from '@nestjs/config';
import { redisConnectionOptions } from '@fas/shared';

export const bullAsyncConfig: SharedBullAsyncConfiguration = {
  inject: [ConfigService],
  useFactory: (config: ConfigService): BullModuleOptions => ({
    redis: redisConnectionOptions(config),
  }),
};
