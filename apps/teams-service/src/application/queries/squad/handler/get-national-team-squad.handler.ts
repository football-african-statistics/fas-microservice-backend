import { IQueryHandler, QueryHandler } from '@nestjs/cqrs';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, In } from 'typeorm';
import { NotFoundException, BadRequestException } from '@nestjs/common';

import { TeamOrmEntity } from '@infrastructure/persistence/postgres/entities/team.orm-entity';
import { PlayerOrmEntity } from '@infrastructure/persistence/postgres/entities/player.orm-entity';
import { PlayerInternationalCapOrmEntity } from '@infrastructure/persistence/postgres/entities/player-international-cap.orm-entity';
import { PlayerAchievementOrmEntity } from '@infrastructure/persistence/postgres/entities/player-achievement.orm-entity';
import { CoachOrmEntity } from '@infrastructure/persistence/postgres/entities/coach.orm-entity';
import {
  NationalTeamSquadType,
  SquadPlayerType,
  AfconHistoryType,
} from '@interfaces/graphql/types/national-team-squad.type';
import { GetNationalTeamSquadQuery } from '../get-national-team-squad.query';

/**
 * Builds a national team's squad view.
 *
 * Membership is derived from international caps: a player belongs to this
 * national team if they have at least one cap recorded with this team_id. This
 * is a stronger signal than nationality alone (it reflects who actually played
 * for the team) and avoids a curated call-up, which is FP-91's responsibility.
 *
 * Players are grouped by position; caps are the count of that player's caps
 * with this team. Coach comes from coach.current_team_id. AFCON history is
 * derived from player_achievements whose title mentions AFCON/CAN.
 */
@QueryHandler(GetNationalTeamSquadQuery)
export class GetNationalTeamSquadHandler implements IQueryHandler<GetNationalTeamSquadQuery> {
  constructor(
    @InjectRepository(TeamOrmEntity)
    private readonly teamRepo: Repository<TeamOrmEntity>,
    @InjectRepository(PlayerOrmEntity)
    private readonly playerRepo: Repository<PlayerOrmEntity>,
    @InjectRepository(PlayerInternationalCapOrmEntity)
    private readonly capRepo: Repository<PlayerInternationalCapOrmEntity>,
    @InjectRepository(PlayerAchievementOrmEntity)
    private readonly achievementRepo: Repository<PlayerAchievementOrmEntity>,
    @InjectRepository(CoachOrmEntity)
    private readonly coachRepo: Repository<CoachOrmEntity>,
  ) {}

  async execute(query: GetNationalTeamSquadQuery): Promise<NationalTeamSquadType> {
    const team = await this.teamRepo.findOne({ where: { id: query.teamId } });
    if (!team) {
      throw new NotFoundException(`Team ${query.teamId} not found`);
    }
    if (!team.isNationalTeam) {
      throw new BadRequestException(`Team ${query.teamId} is not a national team`);
    }

    // Caps with this national team → membership + caps count per player.
    const caps = await this.capRepo.find({ where: { teamId: query.teamId } });
    const capsByPlayer = new Map<string, number>();
    for (const cap of caps) {
      capsByPlayer.set(cap.playerId, (capsByPlayer.get(cap.playerId) ?? 0) + 1);
    }

    const playerIds = [...capsByPlayer.keys()];
    const players = playerIds.length
      ? await this.playerRepo.find({ where: { id: In(playerIds) } })
      : [];

    const toSquadPlayer = (p: PlayerOrmEntity): SquadPlayerType => ({
      playerId: p.id,
      name: `${p.firstName} ${p.lastName}`.trim(),
      shirtNumber: p.shirtNumber,
      position: p.position,
      clubTeamId: p.teamId,
      caps: capsByPlayer.get(p.id) ?? 0,
      marketValue: p.marketValue,
      isCaptain: p.isCaptain,
    });

    const squad = players.map(toSquadPlayer);
    const byPosition = (pos: string) =>
      squad
        .filter((s) => s.position === pos)
        .sort((a, b) => (a.shirtNumber ?? 999) - (b.shirtNumber ?? 999));

    const coachEntity = await this.coachRepo.findOne({
      where: { currentTeamId: query.teamId },
    });
    const coach = coachEntity
      ? {
          coachId: coachEntity.id,
          name: `${coachEntity.firstName} ${coachEntity.lastName}`.trim(),
          nationality: coachEntity.nationality,
          assistantName: coachEntity.assistantName,
        }
      : undefined;

    const afconHistory = playerIds.length ? await this.buildAfconHistory(playerIds) : [];

    return {
      teamId: team.id,
      teamName: team.name,
      fifaRanking: team.fifaRanking,
      coach,
      goalkeepers: byPosition('GOALKEEPER'),
      defenders: byPosition('DEFENDER'),
      midfielders: byPosition('MIDFIELDER'),
      forwards: byPosition('FORWARD'),
      afconHistory,
    };
  }

  /**
   * Derives distinct AFCON entries from the squad players' achievements.
   * Matches titles mentioning AFCON, "Africa Cup of Nations" or the French
   * "CAN" (Coupe d'Afrique des Nations). Deduplicated by title+year.
   */
  private async buildAfconHistory(playerIds: string[]): Promise<AfconHistoryType[]> {
    const achievements = await this.achievementRepo.find({
      where: { playerId: In(playerIds) },
    });

    const isAfcon = (title: string) => {
      const t = title.toLowerCase();
      return (
        t.includes('afcon') ||
        t.includes('africa cup') ||
        t.includes('coupe d') ||
        /\bcan\b/.test(t)
      );
    };

    const seen = new Set<string>();
    const history: AfconHistoryType[] = [];
    for (const a of achievements) {
      if (!isAfcon(a.title)) continue;
      const key = `${a.title}::${a.year ?? ''}`;
      if (seen.has(key)) continue;
      seen.add(key);
      history.push({ title: a.title, year: a.year });
    }
    return history.sort((x, y) => (y.year ?? 0) - (x.year ?? 0));
  }
}
