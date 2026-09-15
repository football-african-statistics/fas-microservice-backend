import { Injectable, Logger } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { BracketTieOrmEntity } from '@infrastructure/persistence/postgres/entities/bracket-tie.orm-entity';
import { MatchOrmEntity } from '@infrastructure/persistence/postgres/entities/match.orm-entity';
import { FixtureOrmEntity } from '@infrastructure/persistence/postgres/entities/fixture.orm-entity';

/**
 * Resolves knockout ties and advances winners through the bracket.
 *
 * A tie is decided when all its legs are FINISHED. The winner is determined by:
 *   1. aggregate score over the legs;
 *   2. if level, extra-time goals (if recorded);
 *   3. if still level, the penalty shootout.
 * The winner is written to the tie and placed into its next tie's slot; when
 * that next tie then has both teams, its match is created automatically.
 */
@Injectable()
export class BracketAdvancementService {
  private readonly logger = new Logger(BracketAdvancementService.name);

  constructor(
    @InjectRepository(BracketTieOrmEntity)
    private readonly tieRepo: Repository<BracketTieOrmEntity>,
    @InjectRepository(MatchOrmEntity)
    private readonly matchRepo: Repository<MatchOrmEntity>,
    @InjectRepository(FixtureOrmEntity)
    private readonly fixtureRepo: Repository<FixtureOrmEntity>,
  ) {}

  /**
   * Given a finished match, find the tie it belongs to (by the two teams within
   * the same stage) and try to resolve + advance it.
   */
  async onMatchFinished(match: MatchOrmEntity): Promise<void> {
    const fixture = await this.fixtureRepo.findOne({ where: { id: match.fixtureId } });
    if (!fixture) return;

    const ties = await this.tieRepo.find({ where: { stageId: fixture.stageId } });
    const tie = ties.find(
      (t) =>
        (t.homeTeamId === match.homeTeamId && t.awayTeamId === match.awayTeamId) ||
        (t.homeTeamId === match.awayTeamId && t.awayTeamId === match.homeTeamId),
    );
    if (!tie || tie.winnerTeamId) return; // not a bracket tie, or already resolved

    await this.resolveTie(tie);
  }

  private async resolveTie(tie: BracketTieOrmEntity): Promise<void> {
    if (!tie.homeTeamId || !tie.awayTeamId) return;

    const matches = await this.matchRepo.find({
      where: [
        { homeTeamId: tie.homeTeamId, awayTeamId: tie.awayTeamId },
        { homeTeamId: tie.awayTeamId, awayTeamId: tie.homeTeamId },
      ],
    });
    const legs = matches.filter((m) => m.status === 'FINISHED');
    if (legs.length < tie.legs) return; // not all legs played yet

    const winner = this.decideWinner(tie, legs);
    if (!winner) return; // undecided (e.g. draw with no penalties recorded)

    tie.winnerTeamId = winner;
    await this.tieRepo.save(tie);
    this.logger.log(`Tie ${tie.id} (${tie.roundName}) resolved: winner ${winner}`);

    await this.placeWinnerIntoNextTie(tie, winner);
  }

  /** Aggregate goals for `teamId` across the tie's legs (regulation + ET). */
  private decideWinner(tie: BracketTieOrmEntity, legs: MatchOrmEntity[]): string | undefined {
    const home = tie.homeTeamId!;
    const away = tie.awayTeamId!;
    let homeAgg = 0;
    let awayAgg = 0;
    let homePens = 0;
    let awayPens = 0;

    for (const m of legs) {
      const hIsHome = m.homeTeamId === home;
      const hScore = (m.homeScore ?? 0) + (m.homeScoreEt ?? 0);
      const aScore = (m.awayScore ?? 0) + (m.awayScoreEt ?? 0);
      homeAgg += hIsHome ? hScore : aScore;
      awayAgg += hIsHome ? aScore : hScore;
      // Penalties only matter on the deciding (last) leg; take whatever is set.
      if (m.homePenalties != null || m.awayPenalties != null) {
        homePens += hIsHome ? (m.homePenalties ?? 0) : (m.awayPenalties ?? 0);
        awayPens += hIsHome ? (m.awayPenalties ?? 0) : (m.homePenalties ?? 0);
      }
    }

    if (homeAgg > awayAgg) return home;
    if (awayAgg > homeAgg) return away;
    // Level on aggregate → penalties.
    if (homePens > awayPens) return home;
    if (awayPens > homePens) return away;
    return undefined; // still level / not enough data to decide
  }

  private async placeWinnerIntoNextTie(tie: BracketTieOrmEntity, winner: string): Promise<void> {
    if (!tie.nextTieId) return; // this was the final

    const next = await this.tieRepo.findOne({ where: { id: tie.nextTieId } });
    if (!next) return;

    if (tie.nextSlot === 'AWAY') next.awayTeamId = winner;
    else next.homeTeamId = winner;
    await this.tieRepo.save(next);

    // If the next tie now has both teams, create its match automatically.
    if (next.homeTeamId && next.awayTeamId) {
      await this.createTieMatch(next);
    }
  }

  private async createTieMatch(tie: BracketTieOrmEntity): Promise<void> {
    // Avoid duplicate match creation if one already exists for this pairing.
    const already = await this.matchRepo.findOne({
      where: [
        { homeTeamId: tie.homeTeamId!, awayTeamId: tie.awayTeamId! },
        { homeTeamId: tie.awayTeamId!, awayTeamId: tie.homeTeamId! },
      ],
    });
    if (already) return;

    // Find or create a fixture for this round in the stage.
    let fixture = await this.fixtureRepo.findOne({
      where: { stageId: tie.stageId, matchdayNumber: tie.round },
    });
    if (!fixture) {
      fixture = await this.fixtureRepo.save(
        this.fixtureRepo.create({
          stageId: tie.stageId,
          matchdayNumber: tie.round,
          label: tie.roundName,
        }),
      );
    }

    await this.matchRepo.save(
      this.matchRepo.create({
        fixtureId: fixture.id,
        homeTeamId: tie.homeTeamId!,
        awayTeamId: tie.awayTeamId!,
        status: 'SCHEDULED',
      }),
    );
    this.logger.log(`Created next-round match for tie ${tie.id} (${tie.roundName})`);
  }
}
