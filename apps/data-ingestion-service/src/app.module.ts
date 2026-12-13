import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { CqrsModule } from '@nestjs/cqrs';
import { TypeOrmModule } from '@nestjs/typeorm';
import { GraphQLModule } from '@nestjs/graphql';
import { ApolloFederationDriver, ApolloFederationDriverConfig } from '@nestjs/apollo';
import { ScheduleModule } from '@nestjs/schedule';
import { AuditModule, SharedModule } from '@fas/shared';

import { Entities } from '@infrastructure/persistence/postgres/entities';
import { Resolvers } from '@interfaces/graphql/resolvers';
import { CommandHandlers } from '@application/commands';
import {
  OcrExtractionWorker,
  OcrJobFailureService,
  MediaConvertEventsWorker,
  AvScanEventsWorker,
} from '@application/workers';
import { DocumentQualityService } from '@application/services/document-quality.service';
import { TranscodeService } from '@application/services/transcode.service';
import { TranscodePollerService } from '@application/services/transcode-poller.service';
import { AvScanPollerService } from '@application/services/av-scan-poller.service';
import { AvResultService } from '@application/services/av-result.service';
import { IngestionEntityCreatedListener } from '@application/listeners/ingestion-entity-created.listener';
import {
  MineruAdapter,
  DocumentNotifierGrpcAdapter,
  MediaStatusNotifierGrpcAdapter,
  LlmExtractorProvider,
} from '@infrastructure/adapters';
import { OCR_PROVIDER, DOCUMENT_NOTIFIER, MEDIA_STATUS_NOTIFIER } from '@domain/ports';

import appConfig from '@infrastructure/config/app.config';
import { typeOrmAsyncConfig } from '@infrastructure/config/typeorm.config';
import { IngestionScopeResolver } from '@infrastructure/authz/ingestion-scope.resolver';

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true, load: [appConfig] }),
    CqrsModule,
    GraphQLModule.forRoot<ApolloFederationDriverConfig>({
      driver: ApolloFederationDriver,
      autoSchemaFile: { federation: 2 },
      playground: true,
      csrfPrevention: false,
    }),
    TypeOrmModule.forRootAsync(typeOrmAsyncConfig),
    TypeOrmModule.forFeature(Entities),
    ScheduleModule.forRoot(),
    SharedModule.forRoot(),
    AuditModule.forRoot(),
  ],
  providers: [
    { provide: OCR_PROVIDER, useClass: MineruAdapter },
    LlmExtractorProvider,
    { provide: DOCUMENT_NOTIFIER, useClass: DocumentNotifierGrpcAdapter },
    { provide: MEDIA_STATUS_NOTIFIER, useClass: MediaStatusNotifierGrpcAdapter },
    DocumentQualityService,
    TranscodeService,
    TranscodePollerService,
    AvScanPollerService,
    AvResultService,
    IngestionEntityCreatedListener,
    OcrJobFailureService,
    OcrExtractionWorker,
    MediaConvertEventsWorker,
    AvScanEventsWorker,
    ...Resolvers,
    ...CommandHandlers,
    IngestionScopeResolver,
  ],
})
export class AppModule {}
