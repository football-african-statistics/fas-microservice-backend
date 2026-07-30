import { CommandHandler, ICommandHandler } from '@nestjs/cqrs';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { NotFoundException } from '@nestjs/common';
import { MatchOrmEntity } from '@infrastructure/persistence/postgres/entities/match.orm-entity';
import { FixtureOrmEntity } from '@infrastructure/persistence/postgres/entities/fixture.orm-entity';
import { UpdateMatchCommand } from '../update-match.command';
import { StandingsService } from '@application/services/standings.service';

@CommandHandler(UpdateMatchCommand)
export class UpdateMatchHandler implements ICommandHandler<UpdateMatchCommand> {
  constructor(
    @InjectRepository(MatchOrmEntity)
    private readonly repo: Repository<MatchOrmEntity>,
    @InjectRepository(FixtureOrmEntity)
    private readonly fixtureRepo: Repository<FixtureOrmEntity>,
    private readonly standingsService: StandingsService,
  ) {}

  async execute(command: UpdateMatchCommand) {
    const { input } = command;
    const previous = await this.repo.findOne({ where: { id: input.id } });
    if (!previous) {
      throw new NotFoundException(`Match with id: ${input.id} not found`);
    }

    const preload = await this.repo.preload({ ...input });
    const saved = await this.repo.save(preload!);

    // Recalculate standings when match is finished
    if (input.status === 'FINISHED' && previous.status !== 'FINISHED') {
      const fixture = await this.fixtureRepo.findOne({ where: { id: saved.fixtureId } });
      if (fixture) {
        await this.standingsService.recalculate(fixture.stageId);
      }
    }

    return saved;
  }
}
