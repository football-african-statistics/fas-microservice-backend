import { CreateSeasonHandler } from '@application/commands/season/handler/create-season.handler';
import { UpdateSeasonHandler } from '@application/commands/season/handler/update-season.handler';
import { DeleteSeasonHandler } from '@application/commands/season/handler/delete-season.handler';
import { CreateCompetitionHandler } from '@application/commands/competition/handler/create-competition.handler';
import { UpdateCompetitionHandler } from '@application/commands/competition/handler/update-competition.handler';
import { DeleteCompetitionHandler } from '@application/commands/competition/handler/delete-competition.handler';
import { CreateStageHandler } from '@application/commands/stage/handler/create-stage.handler';
import { UpdateStageHandler } from '@application/commands/stage/handler/update-stage.handler';
import { DeleteStageHandler } from '@application/commands/stage/handler/delete-stage.handler';
import { CreateFixtureHandler } from '@application/commands/fixture/handler/create-fixture.handler';
import { UpdateFixtureHandler } from '@application/commands/fixture/handler/update-fixture.handler';
import { DeleteFixtureHandler } from '@application/commands/fixture/handler/delete-fixture.handler';
import { CreateMatchHandler } from '@application/commands/match/handler/create-match.handler';
import { UpdateMatchHandler } from '@application/commands/match/handler/update-match.handler';
import { DeleteMatchHandler } from '@application/commands/match/handler/delete-match.handler';
import { CreateMatchEventHandler } from '@application/commands/match-event/handler/create-match-event.handler';
import { UpdateMatchEventHandler } from '@application/commands/match-event/handler/update-match-event.handler';
import { DeleteMatchEventHandler } from '@application/commands/match-event/handler/delete-match-event.handler';
import { CreateMatchLineupHandler } from '@application/commands/match-lineup/handler/create-match-lineup.handler';
import { UpdateMatchLineupHandler } from '@application/commands/match-lineup/handler/update-match-lineup.handler';
import { DeleteMatchLineupHandler } from '@application/commands/match-lineup/handler/delete-match-lineup.handler';
import { UpsertTeamMatchStatisticHandler } from '@application/commands/team-match-statistic/handler/upsert-team-match-statistic.handler';
import { UpsertPlayerMatchStatisticHandler } from '@application/commands/player-match-statistic/handler/upsert-player-match-statistic.handler';
import { GenerateLeagueScheduleHandler } from '@application/commands/league-schedule/handler/generate-league-schedule.handler';
import { GenerateCupBracketHandler } from '@application/commands/cup-bracket/handler/generate-cup-bracket.handler';
import { GenerateHybridGroupsHandler } from '@application/commands/hybrid/handler/generate-hybrid-groups.handler';
import { GenerateHybridKnockoutHandler } from '@application/commands/hybrid/handler/generate-hybrid-knockout.handler';
import { AssignRefereeHandler } from '@application/commands/referee-assignment/handler/assign-referee.handler';
import { PublishRefereeCrewHandler } from '@application/commands/referee-assignment/handler/publish-referee-crew.handler';
import { RemoveRefereeAssignmentHandler } from '@application/commands/referee-assignment/handler/remove-referee-assignment.handler';

export const CommandHandlers = [
  CreateSeasonHandler,
  UpdateSeasonHandler,
  DeleteSeasonHandler,
  CreateCompetitionHandler,
  UpdateCompetitionHandler,
  DeleteCompetitionHandler,
  CreateStageHandler,
  UpdateStageHandler,
  DeleteStageHandler,
  CreateFixtureHandler,
  UpdateFixtureHandler,
  DeleteFixtureHandler,
  CreateMatchHandler,
  UpdateMatchHandler,
  DeleteMatchHandler,
  CreateMatchEventHandler,
  UpdateMatchEventHandler,
  DeleteMatchEventHandler,
  CreateMatchLineupHandler,
  UpdateMatchLineupHandler,
  DeleteMatchLineupHandler,
  UpsertTeamMatchStatisticHandler,
  UpsertPlayerMatchStatisticHandler,
  GenerateLeagueScheduleHandler,
  GenerateCupBracketHandler,
  GenerateHybridGroupsHandler,
  GenerateHybridKnockoutHandler,
  AssignRefereeHandler,
  PublishRefereeCrewHandler,
  RemoveRefereeAssignmentHandler,
];
