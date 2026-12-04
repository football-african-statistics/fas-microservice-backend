import { CommandHandler, ICommandHandler } from '@nestjs/cqrs';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, Not } from 'typeorm';
import { BadRequestException, NotFoundException } from '@nestjs/common';

import { MatchRefereeAssignmentOrmEntity } from '@infrastructure/persistence/postgres/entities/match-referee-assignment.orm-entity';
import { MatchOrmEntity } from '@infrastructure/persistence/postgres/entities/match.orm-entity';
import { AssignRefereeCommand } from '../assign-referee.command';

/** Minimum gap (in hours) two matches must be apart for the same referee. */
const DOUBLE_BOOKING_WINDOW_HOURS = 6;

/**
 * Assigns a referee to a role in a match's crew. Idempotent per (matchId, role):
 * re-assigning a role replaces the referee in that slot.
 *
 * Conflict-of-interest / availability validation performed here:
 *  - The referee cannot officiate one of the two teams playing (a referee id
 *    that matches homeTeamId/awayTeamId is rejected as an obvious conflict).
 *  - The referee cannot be double-booked: assigned to another match whose
 *    kick-off is within DOUBLE_BOOKING_WINDOW_HOURS.
 *
 * Club affiliation of a referee (e.g. "is a member/employee of club X") lives in
 * teams-service and is not available here; that portion of the conflict check is
 * expected to be enforced upstream when the referee registry exposes affiliation.
 */
@CommandHandler(AssignRefereeCommand)
export class AssignRefereeHandler implements ICommandHandler<AssignRefereeCommand> {
  constructor(
    @InjectRepository(MatchRefereeAssignmentOrmEntity)
    private readonly repo: Repository<MatchRefereeAssignmentOrmEntity>,
    @InjectRepository(MatchOrmEntity)
    private readonly matchRepo: Repository<MatchOrmEntity>,
  ) {}

  async execute(command: AssignRefereeCommand) {
    const { input } = command;

    const match = await this.matchRepo.findOne({ where: { id: input.matchId } });
    if (!match) {
      throw new NotFoundException(`Match ${input.matchId} not found`);
    }

    if (input.refereeId) {
      await this.assertNoConflict(input.refereeId, match);
    }

    const existing = await this.repo.findOne({
      where: { matchId: input.matchId, role: input.role },
    });

    const entity = existing
      ? this.repo.merge(existing, {
          refereeId: input.refereeId,
          refereeName: input.refereeName,
        })
      : this.repo.create({
          matchId: input.matchId,
          role: input.role,
          refereeId: input.refereeId,
          refereeName: input.refereeName,
          status: 'RESTRICTED',
        });

    return this.repo.save(entity);
  }

  private async assertNoConflict(refereeId: string, match: MatchOrmEntity) {
    // 1) Referee tied to one of the competing teams.
    if (refereeId === match.homeTeamId || refereeId === match.awayTeamId) {
      throw new BadRequestException(
        'Conflict of interest: the referee is tied to one of the teams in this match',
      );
    }

    // 2) Double-booking on another match with a nearby kick-off.
    if (match.kickOff) {
      const windowMs = DOUBLE_BOOKING_WINDOW_HOURS * 60 * 60 * 1000;
      const from = new Date(match.kickOff.getTime() - windowMs);
      const to = new Date(match.kickOff.getTime() + windowMs);

      const clashes = await this.repo.find({
        where: { refereeId, matchId: Not(match.id) },
        relations: { match: true },
      });
      const overlapping = clashes.find(
        (c) => c.match?.kickOff && c.match.kickOff >= from && c.match.kickOff <= to,
      );
      if (overlapping) {
        throw new BadRequestException(
          'Availability conflict: the referee is already assigned to another match at that time',
        );
      }
    }
  }
}
