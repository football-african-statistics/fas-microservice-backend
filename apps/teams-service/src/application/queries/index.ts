import { GetCoachAttributeScoreByIdHandler } from '@application/queries/coach-attribute-score/handler/get-coach-attribute-score-by-id.handler';
import { GetCoachAttributeScoresHandler } from '@application/queries/coach-attribute-score/handler/get-coach-attribute-scores.handler';
import { GetCoachHistoriesHandler } from '@application/queries/coach-history/handler/get-coach-histories.handler';
import { GetCoachHistoryByIdHandler } from '@application/queries/coach-history/handler/get-coach-history-by-id.handler';
import { GetCoachTacticalAttributeByIdHandler } from '@application/queries/coach-tactical-attribute/handler/get-coach-tactical-attribute-by-id.handler';
import { GetCoachTacticalAttributesHandler } from '@application/queries/coach-tactical-attribute/handler/get-coach-tactical-attributes.handler';
import { GetCoachByIdHandler } from '@application/queries/coach/handler/get-coach-by-id.handler';
import { GetCoachesHandler } from '@application/queries/coach/handler/get-coaches.handler';
import { GetFeaturedTeamByIdHandler } from '@application/queries/featured-team/handler/get-featured-team-by-id.handler';
import { GetFeaturedTeamsHandler } from '@application/queries/featured-team/handler/get-featured-teams.handler';
import { GetPlayerByIdHandler } from '@application/queries/player/handler/get-player-by-id.handler';
import { GetPlayersHandler } from '@application/queries/player/handler/get-players.handler';
import { GetMyPlayerHandler } from '@application/queries/player/handler/get-my-player.handler';
import { GetRefereeByIdHandler } from '@application/queries/referee/handler/get-referee-by-id.handler';
import { GetRefereesHandler } from '@application/queries/referee/handler/get-referees.handler';
import { GetMyRefereeHandler } from '@application/queries/referee/handler/get-my-referee.handler';
import { GetTeamByIdHandler } from '@application/queries/team/handler/get-team-by-id.handler';
import { GetTeamsHandler } from '@application/queries/team/handler/get-teams.handler';
import { GetMyTeamsHandler } from '@application/queries/team/handler/get-my-teams.handler';
import { GetMyCoachHandler } from '@application/queries/coach/handler/get-my-coach.handler';
import { GetNationalTeamSquadHandler } from '@application/queries/squad/handler/get-national-team-squad.handler';
import { GetRefereeEvaluationsHandler } from '@application/queries/referee-evaluation/handler/get-referee-evaluations.handler';
import { GetRefereeEvaluationSummaryHandler } from '@application/queries/referee-evaluation/handler/get-referee-evaluation-summary.handler';
import { GetSquadCallUpsHandler } from '@application/queries/squad-call-up/handler/get-squad-call-ups.handler';
import { GetSquadCallUpByIdHandler } from '@application/queries/squad-call-up/handler/get-squad-call-up-by-id.handler';
import { SearchHandler } from '@application/queries/search/handler/search.handler';
import { GetAcademiesHandler } from '@application/queries/academy/handler/get-academies.handler';
import { GetAcademyByIdHandler } from '@application/queries/academy/handler/get-academy-by-id.handler';
import { GetAgentsHandler } from '@application/queries/agent/handler/get-agents.handler';
import { GetAgentByIdHandler } from '@application/queries/agent/handler/get-agent-by-id.handler';
import { GetAgentContactsHandler } from '@application/queries/agent/handler/get-agent-contacts.handler';

export const QueryHandlers = [
  GetAcademiesHandler,
  GetAgentsHandler,
  GetAgentByIdHandler,
  GetAgentContactsHandler,
  GetAcademyByIdHandler,
  GetTeamsHandler,
  GetTeamByIdHandler,
  GetPlayersHandler,
  GetPlayerByIdHandler,
  GetMyPlayerHandler,
  GetCoachesHandler,
  GetCoachByIdHandler,
  GetMyCoachHandler,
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
  GetMyRefereeHandler,
  GetMyTeamsHandler,
  GetNationalTeamSquadHandler,
  GetRefereeEvaluationsHandler,
  GetRefereeEvaluationSummaryHandler,
  GetSquadCallUpsHandler,
  GetSquadCallUpByIdHandler,
  SearchHandler,
];
