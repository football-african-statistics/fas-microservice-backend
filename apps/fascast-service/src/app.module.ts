import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { CqrsModule } from '@nestjs/cqrs';
import { GraphQLModule } from '@nestjs/graphql';
import { ApolloFederationDriver, ApolloFederationDriverConfig } from '@nestjs/apollo';
import { ScheduleModule } from '@nestjs/schedule';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AuditModule, SharedModule } from '@fas/shared';
import { HelpersModule } from '@fas/helpers';

import appConfig from '@infrastructure/config/app.config';
import { typeOrmAsyncConfig } from '@infrastructure/config/typeorm.config';
import { Entities } from '@infrastructure/persistence/postgres/entities';
import { FascastResolver } from '@interfaces/graphql/resolvers/fascast.resolver';

import { CommandHandlers } from '@application/commands';
import { QueryHandlers } from '@application/queries';
import { FascastMediaService } from '@application/services/fascast-media.service';

import { PodcastTypeOrmRepository } from '@infrastructure/persistence/postgres/adapters/podcast-typeorm.repository';
import { EpisodeTypeOrmRepository } from '@infrastructure/persistence/postgres/adapters/episode-typeorm.repository';
import { S3FascastStorageAdapter } from '@infrastructure/adapters/s3-fascast-storage.adapter';

import { PODCAST_REPOSITORY } from '@domain/ports/podcast-repository.interface';
import { EPISODE_REPOSITORY } from '@domain/ports/episode-repository.interface';
import { FASCAST_STORAGE } from '@domain/ports/fascast-storage.interface';
import {
  ReferenceReconciliationService,
  referenceResolverProvider,
} from '@application/services/reference-reconciliation.service';
import { FascastScopeResolver } from '@infrastructure/authz/fascast-scope.resolver';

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
    ScheduleModule.forRoot(),
    HelpersModule,
    SharedModule.forRoot(),
    AuditModule.forRoot(),
  ],
  providers: [
    FascastResolver,
    FascastMediaService,
    ReferenceReconciliationService,
    referenceResolverProvider,
    { provide: PODCAST_REPOSITORY, useClass: PodcastTypeOrmRepository },
    { provide: EPISODE_REPOSITORY, useClass: EpisodeTypeOrmRepository },
    { provide: FASCAST_STORAGE, useClass: S3FascastStorageAdapter },
    ...CommandHandlers,
    ...QueryHandlers,
    FascastScopeResolver,
  ],
})
export class AppModule {}
