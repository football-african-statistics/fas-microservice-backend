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
import { RefereeOrmEntity } from './infrastructure/persistence/postgres/entities/referee.orm-entity';

// Resolvers
import { TeamResolver } from './interfaces/graphql/team.resolver';
import { PlayerResolver } from './interfaces/graphql/player.resolver';
import { CoachResolver } from './interfaces/graphql/coach.resolver';
import { CoachHistoryResolver } from './interfaces/graphql/coach-history.resolver';
import { CoachTacticalAttributeResolver } from './interfaces/graphql/coach-tactical-attribute.resolver';
import { CoachAttributeScoreResolver } from './interfaces/graphql/coach-attribute-score.resolver';
import { FeaturedTeamResolver } from './interfaces/graphql/featured-team.resolver';
import { RefereeResolver } from './interfaces/graphql/referee.resolver';

// Command Handlers
import { CreateTeamHandler } from './application/commands/team/handler/create-team.handler';
import { UpdateTeamHandler } from './application/commands/team/handler/update-team.handler';
import { DeleteTeamHandler } from './application/commands/team/handler/delete-team.handler';
import { CreatePlayerHandler } from './application/commands/player/handler/create-player.handler';
import { UpdatePlayerHandler } from './application/commands/player/handler/update-player.handler';
import { DeletePlayerHandler } from './application/commands/player/handler/delete-player.handler';
import { CreateCoachHandler } from './application/commands/coach/handler/create-coach.handler';
import { UpdateCoachHandler } from './application/commands/coach/handler/update-coach.handler';
import { DeleteCoachHandler } from './application/commands/coach/handler/delete-coach.handler';
import { CreateCoachHistoryHandler } from './application/commands/coach-history/handler/create-coach-history.handler';
import { UpdateCoachHistoryHandler } from './application/commands/coach-history/handler/update-coach-history.handler';
import { DeleteCoachHistoryHandler } from './application/commands/coach-history/handler/delete-coach-history.handler';
import { CreateCoachTacticalAttributeHandler } from './application/commands/coach-tactical-attribute/handler/create-coach-tactical-attribute.handler';
import { UpdateCoachTacticalAttributeHandler } from './application/commands/coach-tactical-attribute/handler/update-coach-tactical-attribute.handler';
import { DeleteCoachTacticalAttributeHandler } from './application/commands/coach-tactical-attribute/handler/delete-coach-tactical-attribute.handler';
import { CreateCoachAttributeScoreHandler } from './application/commands/coach-attribute-score/handler/create-coach-attribute-score.handler';
import { UpdateCoachAttributeScoreHandler } from './application/commands/coach-attribute-score/handler/update-coach-attribute-score.handler';
import { DeleteCoachAttributeScoreHandler } from './application/commands/coach-attribute-score/handler/delete-coach-attribute-score.handler';
import { CreateFeaturedTeamHandler } from './application/commands/featured-team/handler/create-featured-team.handler';
import { UpdateFeaturedTeamHandler } from './application/commands/featured-team/handler/update-featured-team.handler';
import { DeleteFeaturedTeamHandler } from './application/commands/featured-team/handler/delete-featured-team.handler';
import { CreateRefereeHandler } from './application/commands/referee/handler/create-referee.handler';
import { UpdateRefereeHandler } from './application/commands/referee/handler/update-referee.handler';
import { DeleteRefereeHandler } from './application/commands/referee/handler/delete-referee.handler';

// Query Handlers
import { GetTeamsHandler } from './application/queries/team/handler/get-teams.handler';
import { GetTeamByIdHandler } from './application/queries/team/handler/get-team-by-id.handler';
import { GetPlayersHandler } from './application/queries/player/handler/get-players.handler';
import { GetPlayerByIdHandler } from './application/queries/player/handler/get-player-by-id.handler';
import { GetCoachesHandler } from './application/queries/coach/handler/get-coaches.handler';
import { GetCoachByIdHandler } from './application/queries/coach/handler/get-coach-by-id.handler';
import { GetCoachHistoriesHandler } from './application/queries/coach-history/handler/get-coach-histories.handler';
import { GetCoachHistoryByIdHandler } from './application/queries/coach-history/handler/get-coach-history-by-id.handler';
import { GetCoachTacticalAttributesHandler } from './application/queries/coach-tactical-attribute/handler/get-coach-tactical-attributes.handler';
import { GetCoachTacticalAttributeByIdHandler } from './application/queries/coach-tactical-attribute/handler/get-coach-tactical-attribute-by-id.handler';
import { GetCoachAttributeScoresHandler } from './application/queries/coach-attribute-score/handler/get-coach-attribute-scores.handler';
import { GetCoachAttributeScoreByIdHandler } from './application/queries/coach-attribute-score/handler/get-coach-attribute-score-by-id.handler';
import { GetFeaturedTeamsHandler } from './application/queries/featured-team/handler/get-featured-teams.handler';
import { GetFeaturedTeamByIdHandler } from './application/queries/featured-team/handler/get-featured-team-by-id.handler';
import { GetRefereesHandler } from './application/queries/referee/handler/get-referees.handler';
import { GetRefereeByIdHandler } from './application/queries/referee/handler/get-referee-by-id.handler';

import appConfig from './infrastructure/config/app.config';
import { typeOrmAsyncConfig } from './infrastructure/config/typeorm.config';

const CommandHandlers = [
  CreateTeamHandler,
  UpdateTeamHandler,
  DeleteTeamHandler,
  CreatePlayerHandler,
  UpdatePlayerHandler,
  DeletePlayerHandler,
  CreateCoachHandler,
  UpdateCoachHandler,
  DeleteCoachHandler,
  CreateCoachHistoryHandler,
  UpdateCoachHistoryHandler,
  DeleteCoachHistoryHandler,
  CreateCoachTacticalAttributeHandler,
  UpdateCoachTacticalAttributeHandler,
  DeleteCoachTacticalAttributeHandler,
  CreateCoachAttributeScoreHandler,
  UpdateCoachAttributeScoreHandler,
  DeleteCoachAttributeScoreHandler,
  CreateFeaturedTeamHandler,
  UpdateFeaturedTeamHandler,
  DeleteFeaturedTeamHandler,
  CreateRefereeHandler,
  UpdateRefereeHandler,
  DeleteRefereeHandler,
];

const QueryHandlers = [
  GetTeamsHandler,
  GetTeamByIdHandler,
  GetPlayersHandler,
  GetPlayerByIdHandler,
  GetCoachesHandler,
  GetCoachByIdHandler,
  GetCoachHistoriesHandler,
  GetCoachHistoryByIdHandler,
  GetCoachTacticalAttributesHandler,
  GetCoachTacticalAttributeByIdHandler,
  GetCoachAttributeScoresHandler,
  GetCoachAttributeScoreByIdHandler,
  GetFeaturedTeamsHandler,
  GetFeaturedTeamByIdHandler,
  GetRefereesHandler,
  GetRefereeByIdHandler,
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
    TypeOrmModule.forFeature([
      TeamOrmEntity,
      PlayerOrmEntity,
      CoachOrmEntity,
      CoachHistoryOrmEntity,
      CoachTacticalAttributeOrmEntity,
      CoachAttributeScoreOrmEntity,
      FeaturedTeamOrmEntity,
      RefereeOrmEntity,
    ]),

    HelpersModule,
    SharedModule.forRoot(),
  ],
  providers: [
    TeamResolver,
    PlayerResolver,
    CoachResolver,
    CoachHistoryResolver,
    CoachTacticalAttributeResolver,
    CoachAttributeScoreResolver,
    FeaturedTeamResolver,
    RefereeResolver,
    ...CommandHandlers,
    ...QueryHandlers,
  ],
})
export class AppModule {}
