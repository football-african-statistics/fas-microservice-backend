import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { CqrsModule } from '@nestjs/cqrs';
import { TypeOrmModule } from '@nestjs/typeorm';
import { GraphQLModule } from '@nestjs/graphql';
import { ApolloFederationDriver, ApolloFederationDriverConfig } from '@nestjs/apollo';
import { SharedModule } from '@fas/shared';

import { IngestionDocumentOrmEntity } from '@infrastructure/persistence/postgres/entities/ingestion-document.orm-entity';

import { IngestionResolver } from '@interfaces/graphql/resolvers/ingestion.resolver';

import { MineruAdapter } from '@infrastructure/adapters/mineru.adapter';
import { Phi4ExtractorAdapter } from '@infrastructure/adapters/phi4-extractor.adapter';
import { OCR_PROVIDER } from '@domain/ports/ocr-provider.interface';
import { LLM_EXTRACTOR } from '@domain/ports/llm-extractor.interface';

import { UploadDocumentHandler } from '@application/commands/handler/upload-document.handler';
import { ProcessDocumentHandler } from '@application/commands/handler/process-document.handler';
import { ReviewDocumentHandler } from '@application/commands/handler/review-document.handler';
import { OcrExtractionWorker } from '@application/workers/ocr-extraction.worker';

import appConfig from '@infrastructure/config/app.config';
import { typeOrmAsyncConfig } from '@infrastructure/config/typeorm.config';

const CommandHandlers = [
  UploadDocumentHandler,
  ProcessDocumentHandler,
  ReviewDocumentHandler,
];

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
    TypeOrmModule.forFeature([IngestionDocumentOrmEntity]),
    SharedModule.forRoot(),
  ],
  providers: [
    { provide: OCR_PROVIDER, useClass: MineruAdapter },
    { provide: LLM_EXTRACTOR, useClass: Phi4ExtractorAdapter },
    OcrExtractionWorker,
    IngestionResolver,
    ...CommandHandlers,
  ],
})
export class AppModule {}
