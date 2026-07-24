import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { CqrsModule } from '@nestjs/cqrs';
import { TypeOrmModule } from '@nestjs/typeorm';
import { MongooseModule } from '@nestjs/mongoose';
import { BullModule } from '@nestjs/bull';
import { GraphQLModule } from '@nestjs/graphql';
import { ApolloFederationDriver, ApolloFederationDriverConfig } from '@nestjs/apollo';
import { ScheduleModule } from '@nestjs/schedule';
import { SharedModule } from '@fas/shared';
import { HelpersModule } from '@fas/helpers';
import { HealthModule } from './infrastructure/health/health.module';
import { MessagingModule } from './infrastructure/messaging/messaging.module';
import { RedisModule } from './infrastructure/persistence/redis/redis.module';

// ORM Entities
import { Entities } from './infrastructure/persistence/postgres/entities';

import { mongooseAsyncConfig } from './infrastructure/config/mongoose.config';
import { CountrySchema } from './infrastructure/persistence/mongo/schemas/country.schema';
import { CountryStatsSchema } from './infrastructure/persistence/mongo/schemas/country-stats.schema';

// Resolvers
import { Resolvers } from './interfaces/graphql/resolvers';

import { ContinentMapSyncJob } from './application/jobs/continent-map-sync.job';

import { ContinentLoader } from './infrastructure/dataloaders/continent.loader';

import appConfig from './infrastructure/config/app.config';
import { typeOrmAsyncConfig } from './infrastructure/config/typeorm.config';
import { bullAsyncConfig } from './infrastructure/config/redis.config';
import { CommandHandlers } from '@application/commands';
import { QueryHandlers } from '@application/queries';

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true, load: [appConfig] }),
    CqrsModule,
    ScheduleModule.forRoot(),
    GraphQLModule.forRoot<ApolloFederationDriverConfig>({
      driver: ApolloFederationDriver,
      autoSchemaFile: { federation: 2 },
      playground: true,
    }),
    TypeOrmModule.forRootAsync(typeOrmAsyncConfig),
    TypeOrmModule.forFeature(Entities),
    MongooseModule.forRootAsync(mongooseAsyncConfig),
    MongooseModule.forFeature([
      { name: 'Country', schema: CountrySchema },
      { name: 'CountryStats', schema: CountryStatsSchema },
    ]),
    BullModule.forRootAsync(bullAsyncConfig),
    MessagingModule,
    RedisModule,
    HealthModule,
    HelpersModule,
    SharedModule.forRoot(),
  ],
  providers: [
    ...Resolvers,
    ContinentMapSyncJob,
    ContinentLoader,
    ...CommandHandlers,
    ...QueryHandlers,
  ],
})
export class AppModule { }
