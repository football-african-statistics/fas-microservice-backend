import { Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { CqrsModule } from '@nestjs/cqrs';
import { TypeOrmModule } from '@nestjs/typeorm';
import { MongooseModule } from '@nestjs/mongoose';
import { BullModule } from '@nestjs/bull';
import { GraphQLModule } from '@nestjs/graphql';
import { ApolloFederationDriver, ApolloFederationDriverConfig } from '@nestjs/apollo';
import { ScheduleModule } from '@nestjs/schedule';
import { AuditModule, SharedModule } from '@fas/shared';
import { HelpersModule } from '@fas/helpers';
import { HealthModule } from '@infrastructure/health/health.module';
import { MessagingModule } from '@infrastructure/messaging/messaging.module';
import { RedisModule } from '@infrastructure/persistence/redis/redis.module';

// ORM Entities
import { Entities } from '@infrastructure/persistence/postgres/entities';

import { mongooseAsyncConfig } from '@infrastructure/config/mongoose.config';
import { CountrySchema } from '@infrastructure/persistence/mongo/schemas/country.schema';
import { CountryStatsSchema } from '@infrastructure/persistence/mongo/schemas/country-stats.schema';

// Resolvers
import { Resolvers } from '@interfaces/graphql/resolvers';

import { ContinentMapSyncJob } from '@application/jobs/continent-map-sync.job';
import { CountryStatsRecalcJob } from '@application/jobs/country-stats-recalc.job';

import { ContinentLoader } from '@infrastructure/dataloaders/continent.loader';

import appConfig from '@infrastructure/config/app.config';
import { typeOrmAsyncConfig } from '@infrastructure/config/typeorm.config';
import { bullAsyncConfig } from '@infrastructure/config/redis.config';
import { CommandHandlers } from '@application/commands';
import { QueryHandlers } from '@application/queries';
import { GeographyScopeResolver } from '@infrastructure/authz/geography-scope.resolver';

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
    // Segunda conexion solo lectura: el cron de estadisticas cuenta jugadores y
    // equipos reales sin que la query continentMap consulte otras BDs.
    TypeOrmModule.forRootAsync({
      name: 'teams',
      inject: [ConfigService],
      useFactory: () => ({
        type: 'postgres' as const,
        host: process.env.POSTGRES_HOST || 'localhost',
        port: parseInt(process.env.POSTGRES_PORT ?? '5432', 10),
        username: process.env.POSTGRES_USER || 'fas',
        password: process.env.POSTGRES_PASSWORD || 'fas',
        database: process.env.TEAMS_POSTGRES_DB || 'fas_teams',
        ssl: process.env.POSTGRES_SSL === 'true' ? { rejectUnauthorized: false } : false,
        entities: [],
        synchronize: false,
      }),
    }),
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
    AuditModule.forRoot(),
  ],
  providers: [
    ...Resolvers,
    ContinentMapSyncJob,
    CountryStatsRecalcJob,
    ContinentLoader,
    ...CommandHandlers,
    ...QueryHandlers,
    GeographyScopeResolver,
  ],
})
export class AppModule {}
