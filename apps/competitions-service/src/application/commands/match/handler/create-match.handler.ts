import { CommandHandler, ICommandHandler } from '@nestjs/cqrs';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { MatchOrmEntity } from '@infrastructure/persistence/postgres/entities/match.orm-entity';
import { FixtureOrmEntity } from '@infrastructure/persistence/postgres/entities/fixture.orm-entity';
import { CreateMatchCommand } from '../create-match.command';
import { StandingsService } from '@application/services/standings.service';
import { MatchEventNotificationPublisher } from '@application/services/match-event-notification.publisher';

@CommandHandler(CreateMatchCommand)
export class CreateMatchHandler implements ICommandHandler<CreateMatchCommand> {
  constructor(
    @InjectRepository(MatchOrmEntity)
    private readonly repo: Repository<MatchOrmEntity>,
    @InjectRepository(FixtureOrmEntity)
    private readonly fixtureRepo: Repository<FixtureOrmEntity>,
    private readonly standingsService: StandingsService,
    private readonly goalNotifications: MatchEventNotificationPublisher,
  ) {}

  async execute(command: CreateMatchCommand) {
    const entity = this.repo.create({ ...command.input });
    const saved = await this.repo.save(entity);

    // Admin/OCR creation may supply an already finished match directly (it
    // does not go through UpdateMatchHandler). Keep a single recalc trigger
    // here so ingestion does not need to duplicate it.
    if (saved.status === 'FINISHED' && saved.fixtureId) {
      const fixture = await this.fixtureRepo.findOne({
        where: { id: saved.fixtureId },
      });
      if (fixture) {
        await this.standingsService.recalculate(fixture.stageId);
      }
      await this.goalNotifications.publishResult(saved, 'created').catch(() => undefined);
    }

    return saved;
  }
}
