import { CreateCoachAttributeScoreHandler } from '@application/commands/coach-attribute-score/handler/create-coach-attribute-score.handler';
import { DeleteCoachAttributeScoreHandler } from '@application/commands/coach-attribute-score/handler/delete-coach-attribute-score.handler';
import { UpdateCoachAttributeScoreHandler } from '@application/commands/coach-attribute-score/handler/update-coach-attribute-score.handler';
import { CreateCoachHistoryHandler } from '@application/commands/coach-history/handler/create-coach-history.handler';
import { DeleteCoachHistoryHandler } from '@application/commands/coach-history/handler/delete-coach-history.handler';
import { UpdateCoachHistoryHandler } from '@application/commands/coach-history/handler/update-coach-history.handler';
import { CreateCoachTacticalAttributeHandler } from '@application/commands/coach-tactical-attribute/handler/create-coach-tactical-attribute.handler';
import { DeleteCoachTacticalAttributeHandler } from '@application/commands/coach-tactical-attribute/handler/delete-coach-tactical-attribute.handler';
import { UpdateCoachTacticalAttributeHandler } from '@application/commands/coach-tactical-attribute/handler/update-coach-tactical-attribute.handler';
import { CreateCoachHandler } from '@application/commands/coach/handler/create-coach.handler';
import { DeleteCoachHandler } from '@application/commands/coach/handler/delete-coach.handler';
import { UpdateCoachHandler } from '@application/commands/coach/handler/update-coach.handler';
import { CreateFeaturedTeamHandler } from '@application/commands/featured-team/handler/create-featured-team.handler';
import { DeleteFeaturedTeamHandler } from '@application/commands/featured-team/handler/delete-featured-team.handler';
import { UpdateFeaturedTeamHandler } from '@application/commands/featured-team/handler/update-featured-team.handler';
import { CreatePlayerHandler } from '@application/commands/player/handler/create-player.handler';
import { DeletePlayerHandler } from '@application/commands/player/handler/delete-player.handler';
import { UpdatePlayerHandler } from '@application/commands/player/handler/update-player.handler';
import { LinkPlayerUserHandler } from '@application/commands/player/handler/link-player-user.handler';
import { CreateRefereeHandler } from '@application/commands/referee/handler/create-referee.handler';
import { DeleteRefereeHandler } from '@application/commands/referee/handler/delete-referee.handler';
import { UpdateRefereeHandler } from '@application/commands/referee/handler/update-referee.handler';
import { LinkRefereeUserHandler } from '@application/commands/referee/handler/link-referee-user.handler';
import { CreateRefereeEvaluationHandler } from '@application/commands/referee-evaluation/handler/create-referee-evaluation.handler';
import { UpdateRefereeEvaluationHandler } from '@application/commands/referee-evaluation/handler/update-referee-evaluation.handler';
import { DeleteRefereeEvaluationHandler } from '@application/commands/referee-evaluation/handler/delete-referee-evaluation.handler';
import { CreateSquadCallUpHandler } from '@application/commands/squad-call-up/handler/create-squad-call-up.handler';
import { AddCallUpPlayerHandler } from '@application/commands/squad-call-up/handler/add-call-up-player.handler';
import { RemoveCallUpPlayerHandler } from '@application/commands/squad-call-up/handler/remove-call-up-player.handler';
import { PublishSquadCallUpHandler } from '@application/commands/squad-call-up/handler/publish-squad-call-up.handler';
import { CreateTeamHandler } from '@application/commands/team/handler/create-team.handler';
import { DeleteTeamHandler } from '@application/commands/team/handler/delete-team.handler';
import { UpdateTeamHandler } from '@application/commands/team/handler/update-team.handler';
import { LinkTeamUserHandler } from '@application/commands/team/handler/link-team-user.handler';
import { LinkCoachUserHandler } from '@application/commands/coach/handler/link-coach-user.handler';
import { CreateAcademyHandler } from '@application/commands/academy/handler/create-academy.handler';
import { UpdateAcademyHandler } from '@application/commands/academy/handler/update-academy.handler';
import { DeleteAcademyHandler } from '@application/commands/academy/handler/delete-academy.handler';

export const CommandHandlers = [
  CreateAcademyHandler,
  UpdateAcademyHandler,
  DeleteAcademyHandler,
  CreateTeamHandler,
  UpdateTeamHandler,
  DeleteTeamHandler,
  CreatePlayerHandler,
  UpdatePlayerHandler,
  DeletePlayerHandler,
  LinkPlayerUserHandler,
  CreateCoachHandler,
  UpdateCoachHandler,
  DeleteCoachHandler,
  LinkCoachUserHandler,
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
  LinkRefereeUserHandler,
  CreateRefereeEvaluationHandler,
  UpdateRefereeEvaluationHandler,
  DeleteRefereeEvaluationHandler,
  LinkTeamUserHandler,
  CreateSquadCallUpHandler,
  AddCallUpPlayerHandler,
  RemoveCallUpPlayerHandler,
  PublishSquadCallUpHandler,
];
