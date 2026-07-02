import { Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { CqrsModule } from '@nestjs/cqrs';
import { TypeOrmModule } from '@nestjs/typeorm';
import { MongooseModule } from '@nestjs/mongoose';
import { BullModule } from '@nestjs/bull';
import { GraphQLModule } from '@nestjs/graphql';
import { ApolloFederationDriver, ApolloFederationDriverConfig } from '@nestjs/apollo';
import { SharedModule } from '@fas/shared';
import { HelpersModule } from '@fas/helpers';
import { HealthModule } from './infrastructure/health/health.module';
import { MessagingModule } from './infrastructure/messaging/messaging.module';
import { RedisModule } from './infrastructure/persistence/redis/redis.module';

// ORM Entities
import { CountryOrmEntity } from './infrastructure/persistence/postgres/entities/country.orm-entity';
import { ContinentOrmEntity } from './infrastructure/persistence/postgres/entities/continent.orm-entity';
import { ConfederationOrmEntity } from './infrastructure/persistence/postgres/entities/confederation.orm-entity';
import { FederationOrmEntity } from './infrastructure/persistence/postgres/entities/federation.orm-entity';

// Mongo Schemas
import { CountrySchema } from './infrastructure/persistence/mongo/schemas/country.schema';

// Resolvers
import { CountryResolver } from './interfaces/graphql/country.resolver';
import { ContinentResolver } from './interfaces/graphql/continent.resolver';
import { ConfederationResolver } from './interfaces/graphql/confederation.resolver';
import { FederationResolver } from './interfaces/graphql/federation.resolver';

// Command Handlers
import { CreateCountryHandler } from './application/commands/country/handler/create-country.handler';
import { UpdateCountryHandler } from './application/commands/country/handler/update-country.handler';
import { DeleteCountryHandler } from './application/commands/country/handler/delete-country.handler';
import { CreateContinentHandler } from './application/commands/continent/handler/create-continent.handler';
import { UpdateContinentHandler } from './application/commands/continent/handler/update-continent.handler';
import { DeleteContinentHandler } from './application/commands/continent/handler/delete-continent.handler';
import { CreateConfederationHandler } from './application/commands/confederation/handler/create-confederation.handler';
import { UpdateConfederationHandler } from './application/commands/confederation/handler/update-confederation.handler';
import { DeleteConfederationHandler } from './application/commands/confederation/handler/delete-confederation.handler';
import { CreateFederationHandler } from './application/commands/federation/handler/create-federation.handler';
import { UpdateFederationHandler } from './application/commands/federation/handler/update-federation.handler';
import { DeleteFederationHandler } from './application/commands/federation/handler/delete-federation.handler';

// Query Handlers
import { GetCountriesHandler } from './application/queries/handlers/get-countries.handler';
import { GetCountryByIdHandler } from './application/queries/handlers/get-country-by-id.handler';
import { GetContinentsHandler } from './application/queries/handlers/get-continents.handler';
import { GetContinentByIdHandler } from './application/queries/handlers/get-continent-by-id.handler';
import { GetConfederationsHandler } from './application/queries/handlers/get-confederations.handler';
import { GetConfederationByIdHandler } from './application/queries/handlers/get-confederation-by-id.handler';
import { GetFederationsHandler } from './application/queries/handlers/get-federations.handler';
import { GetFederationByIdHandler } from './application/queries/handlers/get-federation-by-id.handler';

import appConfig from './infrastructure/config/app.config';
import databaseConfig from './infrastructure/config/database.config';

const CommandHandlers = [
  CreateCountryHandler,
  UpdateCountryHandler,
  DeleteCountryHandler,
  CreateContinentHandler,
  UpdateContinentHandler,
  DeleteContinentHandler,
  CreateConfederationHandler,
  UpdateConfederationHandler,
  DeleteConfederationHandler,
  CreateFederationHandler,
  UpdateFederationHandler,
  DeleteFederationHandler,
];

const QueryHandlers = [
  GetCountriesHandler,
  GetCountryByIdHandler,
  GetContinentsHandler,
  GetContinentByIdHandler,
  GetConfederationsHandler,
  GetConfederationByIdHandler,
  GetFederationsHandler,
  GetFederationByIdHandler,
];

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true, load: [appConfig, databaseConfig] }),
    CqrsModule,

    // GraphQL (code-first, Apollo Federation)
    GraphQLModule.forRoot<ApolloFederationDriverConfig>({
      driver: ApolloFederationDriver,
      autoSchemaFile: { federation: 2 },
      playground: true,
    }),

    // PostgreSQL (Write)
    TypeOrmModule.forRootAsync({
      inject: [ConfigService],
      useFactory: (config: ConfigService) => ({
        type: 'postgres',
        host: config.get('database.postgres.host', 'localhost'),
        port: config.get('database.postgres.port', 5432),
        username: config.get('database.postgres.username', 'fas'),
        password: config.get('database.postgres.password', 'fas'),
        database: config.get('database.postgres.database', 'fas_geography'),
        autoLoadEntities: true,
        synchronize: config.get('app.nodeEnv') === 'development',
        ssl: process.env.POSTGRES_SSL === 'true' ? { rejectUnauthorized: false } : false,
      }),
    }),
    TypeOrmModule.forFeature([
      CountryOrmEntity,
      ContinentOrmEntity,
      ConfederationOrmEntity,
      FederationOrmEntity,
    ]),

    // MongoDB (Read)
    MongooseModule.forRootAsync({
      inject: [ConfigService],
      useFactory: (config: ConfigService) => ({
        uri: config.get('database.mongo.uri'),
      }),
    }),
    MongooseModule.forFeature([{ name: 'Country', schema: CountrySchema }]),

    // Redis / BullMQ
    BullModule.forRootAsync({
      inject: [ConfigService],
      useFactory: (config: ConfigService) => ({
        redis: {
          host: config.get('database.redis.host'),
          port: config.get('database.redis.port'),
        },
      }),
    }),

    MessagingModule,
    RedisModule,
    HealthModule,
    HelpersModule,
    SharedModule.forRoot(),
  ],
  providers: [
    CountryResolver,
    ContinentResolver,
    ConfederationResolver,
    FederationResolver,
    ...CommandHandlers,
    ...QueryHandlers,
  ],
})
export class AppModule {}
