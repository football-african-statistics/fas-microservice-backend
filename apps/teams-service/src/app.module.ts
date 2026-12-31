import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { CqrsModule } from '@nestjs/cqrs';
import { TypeOrmModule } from '@nestjs/typeorm';
import { GraphQLModule } from '@nestjs/graphql';
import { ApolloFederationDriver, ApolloFederationDriverConfig } from '@nestjs/apollo';
import { AuditModule, SharedModule } from '@fas/shared';
import { HelpersModule } from '@fas/helpers';

import { Entities } from '@infrastructure/persistence/postgres/entities';

import { Resolvers } from '@interfaces/graphql/resolvers';

import appConfig from '@infrastructure/config/app.config';
import { typeOrmAsyncConfig } from '@infrastructure/config/typeorm.config';
import { CommandHandlers } from '@application/commands';
import { QueryHandlers } from '@application/queries';
import { IngestionEventListener } from '@application/listeners/ingestion-event.listener';
import { TeamsScopeResolver } from '@infrastructure/authz/teams-scope.resolver';
import { AgentsCacheService } from '@infrastructure/cache/agents-cache.service';

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true, load: [appConfig] }),
    CqrsModule,
    GraphQLModule.forRoot<ApolloFederationDriverConfig>({
      driver: ApolloFederationDriver,
      autoSchemaFile: { federation: 2 },
      playground: true,
    }),

    TypeOrmModule.forRootAsync(typeOrmAsyncConfig),
    TypeOrmModule.forFeature(Entities),

    HelpersModule,
    SharedModule.forRoot(),
    AuditModule.forRoot(),
  ],
  providers: [
    ...Resolvers,
    ...CommandHandlers,
    ...QueryHandlers,
    IngestionEventListener,
    TeamsScopeResolver,
    AgentsCacheService,
  ],
})
export class AppModule {}
