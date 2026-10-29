import { Module } from '@nestjs/common';
import { GraphQLModule } from '@nestjs/graphql';
import { ApolloDriver, type ApolloDriverConfig } from '@nestjs/apollo';
import { ApolloServerPluginLandingPageLocalDefault } from '@apollo/server/plugin/landingPage/default';
import { ConfigModule } from '@nestjs/config';
import { PubsubModule } from './pubsub/pubsub.module';
import { IngestionModule } from './ingestion/ingestion.module';
import { StandingsModule } from './standings/standings.module';
import { MediaModule } from './media/media.module';

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true }),
    GraphQLModule.forRoot<ApolloDriverConfig>({
      driver: ApolloDriver,
      playground: false,
      plugins: [ApolloServerPluginLandingPageLocalDefault()],
      autoSchemaFile: true,
      subscriptions: {
        'graphql-ws': true,
      },
    }),
    PubsubModule,
    IngestionModule,
    StandingsModule,
    MediaModule,
  ],
})
export class WebsocketModule {}
