import { CommandHandler, ICommandHandler } from '@nestjs/cqrs';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { BadRequestException, NotFoundException } from '@nestjs/common';
import { GenerateCupBracketCommand } from '../generate-cup-bracket.command';
import { StageOrmEntity } from '@infrastructure/persistence/postgres/entities/stage.orm-entity';
import { FixtureOrmEntity } from '@infrastructure/persistence/postgres/entities/fixture.orm-entity';
import { MatchOrmEntity } from '@infrastructure/persistence/postgres/entities/match.orm-entity';
import { BracketTieOrmEntity } from '@infrastructure/persistence/postgres/entities/bracket-tie.orm-entity';
import { CupBracketService } from '@application/services/cup-bracket.service';

export interface GeneratedBracketResult {
  stageId: string;
  rounds: number;
  tiesCreated: number;
  firstRoundMatches: number;
}

/**
 * Generates a knockout bracket for a stage: creates all ties (the tree),
 * links each tie to the next round, and creates the first-round matches for
 * ties that already have both teams. Idempotent: refuses to run if the stage
 * already has bracket ties.
 */
@CommandHandler(GenerateCupBracketCommand)
export class GenerateCupBracketHandler implements ICommandHandler<GenerateCupBracketCommand> {
  constructor(
    @InjectRepository(StageOrmEntity)
    private readonly stageRepo: Repository<StageOrmEntity>,
    @InjectRepository(FixtureOrmEntity)
    private readonly fixtureRepo: Repository<FixtureOrmEntity>,
    @InjectRepository(MatchOrmEntity)
    private readonly matchRepo: Repository<MatchOrmEntity>,
    @InjectRepository(BracketTieOrmEntity)
    private readonly tieRepo: Repository<BracketTieOrmEntity>,
    private readonly bracketService: CupBracketService,
  ) {}

  async execute(command: GenerateCupBracketCommand): Promise<GeneratedBracketResult> {
    const { stageId, teamIds, legs = 1 } = command.input;

    const stage = await this.stageRepo.findOne({ where: { id: stageId } });
    if (!stage) throw new NotFoundException(`Stage ${stageId} not found`);

    const existing = await this.tieRepo.count({ where: { stageId } });
    if (existing > 0) {
      throw new BadRequestException(
        `Stage ${stageId} already has a bracket (${existing} ties); delete it before regenerating`,
      );
    }

    const planned = this.bracketService.buildBracket(teamIds);
    if (planned.length === 0) {
      throw new BadRequestException('Need at least 2 distinct teams to build a bracket');
    }

    // Pass 1: persist all ties (without nextTieId yet).
    const saved = await this.tieRepo.save(
      planned.map((p) =>
        this.tieRepo.create({
          stageId,
          round: p.round,
          roundName: p.roundName,
          orderInRound: p.orderInRound,
          legs,
          homeTeamId: p.homeTeamId,
          awayTeamId: p.awayTeamId,
        }),
      ),
    );

    // Index saved ties by round+order to resolve next-tie pointers.
    const byKey = new Map<string, BracketTieOrmEntity>();
    for (const t of saved) byKey.set(`${t.round}:${t.orderInRound}`, t);

    // Pass 2: link nextTieId + slot.
    for (const p of planned) {
      if (p.nextOrder == null) continue;
      const tie = byKey.get(`${p.round}:${p.orderInRound}`)!;
      const next = byKey.get(`${p.round + 1}:${p.nextOrder}`);
      if (next) {
        tie.nextTieId = next.id;
        tie.nextSlot = p.nextSlot;
      }
    }
    await this.tieRepo.save([...byKey.values()]);

    const totalRounds = Math.max(...planned.map((p) => p.round));

    // Create first-round matches for ties that already have both teams.
    let firstRoundMatches = 0;
    const round1WithBoth = saved.filter((t) => t.round === 1 && t.homeTeamId && t.awayTeamId);
    if (round1WithBoth.length > 0) {
      const fixture = await this.fixtureRepo.save(
        this.fixtureRepo.create({
          stageId,
          matchdayNumber: 1,
          label: this.roundLabel(1, totalRounds),
        }),
      );
      const matches = round1WithBoth.map((t) =>
        this.matchRepo.create({
          fixtureId: fixture.id,
          homeTeamId: t.homeTeamId!,
          awayTeamId: t.awayTeamId!,
          status: 'SCHEDULED',
        }),
      );
      await this.matchRepo.save(matches);
      firstRoundMatches = matches.length;
    }

    return {
      stageId,
      rounds: totalRounds,
      tiesCreated: saved.length,
      firstRoundMatches,
    };
  }

  private roundLabel(round: number, totalRounds: number): string {
    const fromEnd = totalRounds - round;
    if (fromEnd === 0) return 'Final';
    if (fromEnd === 1) return 'Semi-final';
    if (fromEnd === 2) return 'Quarter-final';
    return `Round ${round}`;
  }
}
