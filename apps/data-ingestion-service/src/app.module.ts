import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { CqrsModule } from '@nestjs/cqrs';
import { TypeOrmModule } from '@nestjs/typeorm';
import { GraphQLModule } from '@nestjs/graphql';
import { ApolloFederationDriver, ApolloFederationDriverConfig } from '@nestjs/apollo';
import { SharedModule } from '@fas/shared';

import { Entities } from '@infrastructure/persistence/postgres/entities';
import { Resolvers } from '@interfaces/graphql/resolvers';
import { CommandHandlers } from '@application/commands';
import { OcrExtractionWorker } from '@application/workers';
import { MineruAdapter, Phi4ExtractorAdapter } from '@infrastructure/adapters';
import { OCR_PROVIDER, LLM_EXTRACTOR } from '@domain/ports';

import appConfig from '@infrastructure/config/app.config';
import { typeOrmAsyncConfig } from '@infrastructure/config/typeorm.config';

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
    SharedModule.forRoot(),
  ],
  providers: [
    { provide: OCR_PROVIDER, useClass: MineruAdapter },
    { provide: LLM_EXTRACTOR, useClass: Phi4ExtractorAdapter },
    OcrExtractionWorker,
    ...Resolvers,
    ...CommandHandlers,
  ],
})
export class AppModule {}
