import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { CqrsModule } from '@nestjs/cqrs';
import { TypeOrmModule } from '@nestjs/typeorm';
import { GraphQLModule } from '@nestjs/graphql';
import { ApolloFederationDriver, ApolloFederationDriverConfig } from '@nestjs/apollo';
import { SharedModule } from '@fas/shared';
import { HelpersModule } from '@fas/helpers';

// ORM Entities
import { TeamOrmEntity } from './infrastructure/persistence/postgres/entities/team.orm-entity';
import { PlayerOrmEntity } from './infrastructure/persistence/postgres/entities/player.orm-entity';
import { CoachOrmEntity } from './infrastructure/persistence/postgres/entities/coach.orm-entity';
import { CoachHistoryOrmEntity } from './infrastructure/persistence/postgres/entities/coach-history.orm-entity';
import { CoachTacticalAttributeOrmEntity } from './infrastructure/persistence/postgres/entities/coach-tactical-attribute.orm-entity';
import { CoachAttributeScoreOrmEntity } from './infrastructure/persistence/postgres/entities/coach-attribute-score.orm-entity';
import { FeaturedTeamOrmEntity } from './infrastructure/persistence/postgres/entities/featured-team.orm-entity';

import appConfig from './infrastructure/config/app.config';
import { typeOrmAsyncConfig } from './infrastructure/config/typeorm.config';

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
    TypeOrmModule.forFeature([
      TeamOrmEntity,
      PlayerOrmEntity,
      CoachOrmEntity,
      CoachHistoryOrmEntity,
      CoachTacticalAttributeOrmEntity,
      CoachAttributeScoreOrmEntity,
      FeaturedTeamOrmEntity,
    ]),

    HelpersModule,
    SharedModule.forRoot(),
  ],
  providers: [],
})
export class AppModule {}
