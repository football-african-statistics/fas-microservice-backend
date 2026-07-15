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
import { CountryOrmEntity } from './infrastructure/persistence/postgres/entities/country.orm-entity';
import { ContinentOrmEntity } from './infrastructure/persistence/postgres/entities/continent.orm-entity';
import { ConfederationOrmEntity } from './infrastructure/persistence/postgres/entities/confederation.orm-entity';
import { FederationOrmEntity } from './infrastructure/persistence/postgres/entities/federation.orm-entity';
import { AssociationOrmEntity } from './infrastructure/persistence/postgres/entities/association.orm.entity';
import { CityOrmEntity } from './infrastructure/persistence/postgres/entities/city.orm-entity';
import { StadiumOrmEntity } from './infrastructure/persistence/postgres/entities/stadium.orm-entity';

import { mongooseAsyncConfig } from './infrastructure/config/mongoose.config';
import { CountrySchema } from './infrastructure/persistence/mongo/schemas/country.schema';
import { CountryStatsSchema } from './infrastructure/persistence/mongo/schemas/country-stats.schema';

// Resolvers
import { CountryResolver } from './interfaces/graphql/country.resolver';
import { ContinentResolver } from './interfaces/graphql/continent.resolver';
import { ConfederationResolver } from './interfaces/graphql/confederation.resolver';
import { FederationResolver } from './interfaces/graphql/federation.resolver';
import { AssociationResolver } from './interfaces/graphql/association.resolver';
import { ContinentMapResolver } from './interfaces/graphql/continent-map.resolver';
import { CityResolver } from './interfaces/graphql/city.resolver';
import { StadiumResolver } from './interfaces/graphql/stadium.resolver';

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
import { CreateAssociationHandler } from './application/commands/association/handler/create-association.handler';
import { UpdateAssociationHandler } from './application/commands/association/handler/update-association.handler';
import { DeleteAssociationHandler } from './application/commands/association/handler/delete-association.handler';
import { CreateCityHandler } from './application/commands/city/handler/create-city.handler';
import { UpdateCityHandler } from './application/commands/city/handler/update-city.handler';
import { DeleteCityHandler } from './application/commands/city/handler/delete-city.handler';
import { CreateStadiumHandler } from './application/commands/stadium/handler/create-stadium.handler';
import { UpdateStadiumHandler } from './application/commands/stadium/handler/update-stadium.handler';
import { DeleteStadiumHandler } from './application/commands/stadium/handler/delete-stadium.handler';

// Query Handlers
import { GetCountriesHandler } from './application/queries/country/handler/get-countries.handler';
import { GetCountryByIdHandler } from './application/queries/country/handler/get-country-by-id.handler';
import { GetContinentsHandler } from './application/queries/continent/handler/get-continents.handler';
import { GetContinentByIdHandler } from './application/queries/continent/handler/get-continent-by-id.handler';
import { GetConfederationsHandler } from './application/queries/confederation/handler/get-confederations.handler';
import { GetConfederationByIdHandler } from './application/queries/confederation/handler/get-confederation-by-id.handler';
import { GetFederationsHandler } from './application/queries/federation/handler/get-federations.handler';
import { GetFederationByIdHandler } from './application/queries/federation/handler/get-federation-by-id.handler';
import { GetAssociationsHandler } from './application/queries/association/handler/get-associations.handler';
import { GetAssociationByIdHandler } from './application/queries/association/handler/get-association-by-id.handler';
import { GetContinentMapHandler } from './application/queries/continent-map/handler/get-continent-map.handler';
import { GetCitiesHandler } from './application/queries/city/handler/get-cities.handler';
import { GetCityByIdHandler } from './application/queries/city/handler/get-city-by-id.handler';
import { GetStadiumsHandler } from './application/queries/stadium/handler/get-stadiums.handler';
import { GetStadiumByIdHandler } from './application/queries/stadium/handler/get-stadium-by-id.handler';

import { ContinentMapSyncJob } from './application/jobs/continent-map-sync.job';

import { ContinentLoader } from './infrastructure/dataloaders/continent.loader';

import appConfig from './infrastructure/config/app.config';
import { typeOrmAsyncConfig } from './infrastructure/config/typeorm.config';
import { bullAsyncConfig } from './infrastructure/config/redis.config';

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
  CreateAssociationHandler,
  UpdateAssociationHandler,
  DeleteAssociationHandler,
  CreateCityHandler,
  UpdateCityHandler,
  DeleteCityHandler,
  CreateStadiumHandler,
  UpdateStadiumHandler,
  DeleteStadiumHandler,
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
  GetAssociationsHandler,
  GetAssociationByIdHandler,
  GetContinentMapHandler,
  GetCitiesHandler,
  GetCityByIdHandler,
  GetStadiumsHandler,
  GetStadiumByIdHandler,
];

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
    TypeOrmModule.forFeature([
      CountryOrmEntity,
      ContinentOrmEntity,
      ConfederationOrmEntity,
      FederationOrmEntity,
      AssociationOrmEntity,
      CityOrmEntity,
      StadiumOrmEntity,
    ]),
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
    CountryResolver,
    ContinentResolver,
    ConfederationResolver,
    FederationResolver,
    AssociationResolver,
    ContinentMapResolver,
    CityResolver,
    StadiumResolver,
    ContinentMapSyncJob,
    ContinentLoader,
    ...CommandHandlers,
    ...QueryHandlers,
  ],
})
export class AppModule {}
