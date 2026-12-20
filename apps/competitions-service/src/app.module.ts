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
import { StandingsService } from '@application/services/standings.service';
import { PlayerStatsDerivationService } from '@application/services/player-stats-derivation.service';
import { LeagueScheduleService } from '@application/services/league-schedule.service';
import { CupBracketService } from '@application/services/cup-bracket.service';
import { BracketAdvancementService } from '@application/services/bracket-advancement.service';
import { HybridService } from '@application/services/hybrid.service';
import { IngestionEventListener } from '@application/listeners/ingestion-event.listener';
import { StatsRecalcWorker } from '@application/workers/stats-recalc.worker';
import { STANDINGS_NOTIFIER } from '@domain/ports/standings-notifier.interface';
import { StandingsNotifierGrpcAdapter } from '@infrastructure/adapters/standings-notifier.grpc.adapter';
import { CompetitionsScopeResolver } from '@infrastructure/authz/competitions-scope.resolver';
import { StandingsCacheService } from '@infrastructure/cache/standings-cache.service';
import { MatchEventNotificationPublisher } from '@application/services/match-event-notification.publisher';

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
    StandingsService,
    PlayerStatsDerivationService,
    LeagueScheduleService,
    CupBracketService,
    BracketAdvancementService,
    HybridService,
    { provide: STANDINGS_NOTIFIER, useClass: StandingsNotifierGrpcAdapter },
    ...Resolvers,
    ...CommandHandlers,
    ...QueryHandlers,
    IngestionEventListener,
    StatsRecalcWorker,
    CompetitionsScopeResolver,
    StandingsCacheService,
    MatchEventNotificationPublisher,
  ],
})
export class AppModule {}
