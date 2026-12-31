import { TeamResolver } from './team.resolver';
import { PlayerResolver } from './player.resolver';
import { CoachResolver } from './coach.resolver';
import { CoachHistoryResolver } from './coach-history.resolver';
import { CoachTacticalAttributeResolver } from './coach-tactical-attribute.resolver';
import { CoachAttributeScoreResolver } from './coach-attribute-score.resolver';
import { FeaturedTeamResolver } from './featured-team.resolver';
import { RefereeResolver } from './referee.resolver';
import { SquadResolver } from './squad.resolver';
import { SquadCallUpResolver } from './squad-call-up.resolver';
import { SearchResolver } from './search.resolver';
import { RefereeEvaluationResolver } from './referee-evaluation.resolver';
import { AcademyResolver } from './academy.resolver';
import { AgentResolver } from './agent.resolver';

export const Resolvers = [
  AcademyResolver,
  AgentResolver,
  TeamResolver,
  PlayerResolver,
  CoachResolver,
  CoachHistoryResolver,
  CoachTacticalAttributeResolver,
  CoachAttributeScoreResolver,
  FeaturedTeamResolver,
  RefereeResolver,
  SquadResolver,
  SquadCallUpResolver,
  SearchResolver,
  RefereeEvaluationResolver,
];
