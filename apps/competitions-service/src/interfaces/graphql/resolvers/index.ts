import { SeasonResolver } from './season.resolver';
import { CompetitionResolver } from './competition.resolver';
import { StageResolver } from './stage.resolver';
import { FixtureResolver } from './fixture.resolver';
import { MatchResolver } from './match.resolver';
import { MatchEventResolver } from './match-event.resolver';
import { MatchLineupResolver } from './match-lineup.resolver';
import { StandingResolver } from './standing.resolver';
import { TopScorerResolver } from './top-scorer.resolver';
import { TeamMatchStatisticResolver } from './team-match-statistic.resolver';
import { LeagueScheduleResolver } from './league-schedule.resolver';
import { CupBracketResolver } from './cup-bracket.resolver';
import { HybridResolver } from './hybrid.resolver';
import { RefereeAssignmentResolver } from './referee-assignment.resolver';
import { RefereeMatchHistoryResolver } from './referee-match-history.resolver';
import { TopMinutesResolver } from './top-minutes.resolver';
import { TopAssistResolver } from './top-assist.resolver';
import { TeamFormResolver, TeamFormResultResolver } from './team-form.resolver';
import { PlayerMatchStatisticResolver } from './player-match-statistic.resolver';

export const Resolvers = [
  SeasonResolver,
  CompetitionResolver,
  StageResolver,
  FixtureResolver,
  MatchResolver,
  MatchEventResolver,
  MatchLineupResolver,
  StandingResolver,
  TopScorerResolver,
  TeamMatchStatisticResolver,
  LeagueScheduleResolver,
  CupBracketResolver,
  HybridResolver,
  RefereeAssignmentResolver,
  RefereeMatchHistoryResolver,
  TopMinutesResolver,
  TopAssistResolver,
  TeamFormResolver,
  TeamFormResultResolver,
  PlayerMatchStatisticResolver,
];
