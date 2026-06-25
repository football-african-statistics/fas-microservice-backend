import { Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { CqrsModule } from '@nestjs/cqrs';
import { TypeOrmModule } from '@nestjs/typeorm';
import { MongooseModule } from '@nestjs/mongoose';
import { BullModule } from '@nestjs/bull';
import { PassportModule } from '@nestjs/passport';
import { GraphQLModule } from '@nestjs/graphql';
import { ApolloFederationDriver, ApolloFederationDriverConfig } from '@nestjs/apollo';
import { JwtStrategy } from '@fas/shared';
import { HelpersModule } from '@fas/helpers';
import { HealthModule } from './infrastructure/health/health.module';
import { MessagingModule } from './infrastructure/messaging/messaging.module';
import { RedisModule } from './infrastructure/persistence/redis/redis.module';
import { CountryOrmEntity } from './infrastructure/persistence/postgres/entities/country.orm-entity';
import { ContinentOrmEntity } from './infrastructure/persistence/postgres/entities/continent.orm-entity';
import { CountrySchema } from './infrastructure/persistence/mongo/schemas/country.schema';
import { CountryResolver } from './interfaces/graphql/country.resolver';
import { ContinentResolver } from './interfaces/graphql/continent.resolver';
import { CreateCountryHandler } from './application/commands/handlers/create-country.handler';
import { UpdateCountryHandler } from './application/commands/handlers/update-country.handler';
import { DeleteCountryHandler } from './application/commands/handlers/delete-country.handler';
import { CreateContinentHandler } from './application/commands/handlers/create-continent.handler';
import { UpdateContinentHandler } from './application/commands/handlers/update-continent.handler';
import { DeleteContinentHandler } from './application/commands/handlers/delete-continent.handler';
import { GetCountriesHandler } from './application/queries/handlers/get-countries.handler';
import { GetCountryByIdHandler } from './application/queries/handlers/get-country-by-id.handler';
import { GetContinentsHandler } from './application/queries/handlers/get-continents.handler';
import { GetContinentByIdHandler } from './application/queries/handlers/get-continent-by-id.handler';
import appConfig from './infrastructure/config/app.config';
import databaseConfig from './infrastructure/config/database.config';

const CommandHandlers = [
  CreateCountryHandler,
  UpdateCountryHandler,
  DeleteCountryHandler,
  CreateContinentHandler,
  UpdateContinentHandler,
  DeleteContinentHandler,
];
const QueryHandlers = [
  GetCountriesHandler,
  GetCountryByIdHandler,
  GetContinentsHandler,
  GetContinentByIdHandler,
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
    TypeOrmModule.forFeature([CountryOrmEntity, ContinentOrmEntity]),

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
    PassportModule.register({ defaultStrategy: 'jwt' }),
  ],
  providers: [
    CountryResolver,
    ContinentResolver,
    JwtStrategy,
    ...CommandHandlers,
    ...QueryHandlers,
  ],
})
export class AppModule {}
