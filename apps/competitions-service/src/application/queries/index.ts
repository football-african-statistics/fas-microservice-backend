import { GetSeasonsHandler } from '@application/queries/season/handler/get-seasons.handler';
import { GetSeasonByIdHandler } from '@application/queries/season/handler/get-season-by-id.handler';
import { GetCompetitionsHandler } from '@application/queries/competition/handler/get-competitions.handler';
import { GetCompetitionByIdHandler } from '@application/queries/competition/handler/get-competition-by-id.handler';
import { SearchCompetitionsHandler } from '@application/queries/competition/handler/search-competitions.handler';
import { GetStagesHandler } from '@application/queries/stage/handler/get-stages.handler';
import { GetStageByIdHandler } from '@application/queries/stage/handler/get-stage-by-id.handler';
import { GetFixturesHandler } from '@application/queries/fixture/handler/get-fixtures.handler';
import { GetFixtureByIdHandler } from '@application/queries/fixture/handler/get-fixture-by-id.handler';
import { GetMatchesHandler } from '@application/queries/match/handler/get-matches.handler';
import { GetMatchByIdHandler } from '@application/queries/match/handler/get-match-by-id.handler';
import { GetMatchEventsHandler } from '@application/queries/match-event/handler/get-match-events.handler';
import { GetMatchEventByIdHandler } from '@application/queries/match-event/handler/get-match-event-by-id.handler';
import { GetStandingsHandler } from '@application/queries/standing/handler/get-standings.handler';
import { GetTopScorersHandler } from '@application/queries/top-scorer/handler/get-top-scorers.handler';
import { GetTeamMatchStatisticsHandler } from '@application/queries/team-match-statistic/handler/get-team-match-statistics.handler';
import { GetTeamSeasonAveragesHandler } from '@application/queries/team-match-statistic/handler/get-team-season-averages.handler';
import { GetPlayerMatchStatisticsHandler } from '@application/queries/player-match-statistic/handler/get-player-match-statistics.handler';
import { GetPlayerSeasonStatsHandler } from '@application/queries/player-match-statistic/handler/get-player-season-stats.handler';
import { GetCupBracketHandler } from '@application/queries/cup-bracket/handler/get-cup-bracket.handler';
import { GetTopMinutesHandler } from '@application/queries/top-minutes/handler/get-top-minutes.handler';
import { GetTopAssistsHandler } from '@application/queries/top-assist/handler/get-top-assists.handler';
import { GetTeamFormHandler } from '@application/queries/team-form/handler/get-team-form.handler';
import { GetMatchRefereeCrewHandler } from '@application/queries/referee-assignment/handler/get-match-referee-crew.handler';
import { GetRefereeMatchHistoryHandler } from '@application/queries/referee-assignment/handler/get-referee-match-history.handler';

export const QueryHandlers = [
  GetSeasonsHandler,
  GetSeasonByIdHandler,
  GetCompetitionsHandler,
  GetCompetitionByIdHandler,
  SearchCompetitionsHandler,
  GetStagesHandler,
  GetStageByIdHandler,
  GetFixturesHandler,
  GetFixtureByIdHandler,
  GetMatchesHandler,
  GetMatchByIdHandler,
  GetMatchEventsHandler,
  GetMatchEventByIdHandler,
  GetStandingsHandler,
  GetTopScorersHandler,
  GetTeamMatchStatisticsHandler,
  GetTeamSeasonAveragesHandler,
  GetCupBracketHandler,
  GetTopMinutesHandler,
  GetTopAssistsHandler,
  GetTeamFormHandler,
  GetPlayerMatchStatisticsHandler,
  GetPlayerSeasonStatsHandler,
  GetMatchRefereeCrewHandler,
  GetRefereeMatchHistoryHandler,
];
