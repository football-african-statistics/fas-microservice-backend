import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { CqrsModule } from '@nestjs/cqrs';
import { TypeOrmModule } from '@nestjs/typeorm';
import { GraphQLModule } from '@nestjs/graphql';
import { ApolloFederationDriver, ApolloFederationDriverConfig } from '@nestjs/apollo';
import { AuditModule, SharedModule } from '@fas/shared';
import { HelpersModule } from '@fas/helpers';

import { Entities } from '@infrastructure/persistence/postgres/entities';
import { RedisModule } from '@infrastructure/persistence/redis/redis.module';

import { Resolvers } from '@interfaces/graphql/resolvers';

import appConfig from '@infrastructure/config/app.config';
import { typeOrmAsyncConfig } from '@infrastructure/config/typeorm.config';
import { CommandHandlers } from '@application/commands';
import { QueryHandlers } from '@application/queries';
import { SportsEventListener } from '@application/listeners/sports-event.listener';
import { NewsScopeResolver } from '@infrastructure/authz/news-scope.resolver';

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

    RedisModule,
    HelpersModule,
    SharedModule.forRoot(),
    AuditModule.forRoot(),
  ],
  providers: [
    ...Resolvers,
    ...CommandHandlers,
    ...QueryHandlers,
    SportsEventListener,
    NewsScopeResolver,
  ],
})
export class AppModule {}
