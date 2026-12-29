import { CommandHandler, ICommandHandler } from '@nestjs/cqrs';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { NotFoundException } from '@nestjs/common';
import { MatchOrmEntity } from '@infrastructure/persistence/postgres/entities/match.orm-entity';
import { FixtureOrmEntity } from '@infrastructure/persistence/postgres/entities/fixture.orm-entity';
import { DeleteMatchCommand } from '../delete-match.command';
import { StandingsService } from '@application/services/standings.service';
import { MatchEventNotificationPublisher } from '@application/services/match-event-notification.publisher';

@CommandHandler(DeleteMatchCommand)
export class DeleteMatchHandler implements ICommandHandler<DeleteMatchCommand> {
  constructor(
    @InjectRepository(MatchOrmEntity)
    private readonly repo: Repository<MatchOrmEntity>,
    @InjectRepository(FixtureOrmEntity)
    private readonly fixtureRepo: Repository<FixtureOrmEntity>,
    private readonly standingsService: StandingsService,
    private readonly goalNotifications: MatchEventNotificationPublisher,
  ) {}

  async execute(command: DeleteMatchCommand) {
    const entity = await this.repo.findOne({ where: { id: command.id } });
    if (!entity) throw new NotFoundException(`Match with id: ${command.id} not found`);
    const fixture =
      entity.status === 'FINISHED'
        ? await this.fixtureRepo.findOne({ where: { id: entity.fixtureId } })
        : null;
    await this.repo.remove(entity);

    if (fixture) {
      // A deleted result changes the table; rebuild and notify the same way
      // as any other mutation of a finished match.
      await this.standingsService.recalculate(fixture.stageId);
    }
    if (entity.status === 'FINISHED') {
      await this.goalNotifications.publishResult(entity, 'cancelled').catch(() => undefined);
    }
    return true;
  }
}
