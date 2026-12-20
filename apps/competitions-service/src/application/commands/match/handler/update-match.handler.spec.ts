import { Test, TestingModule } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { NotFoundException } from '@nestjs/common';
import { UpdateMatchHandler } from './update-match.handler';
import { UpdateMatchCommand } from '../update-match.command';
import { MatchOrmEntity } from '@infrastructure/persistence/postgres/entities/match.orm-entity';
import { FixtureOrmEntity } from '@infrastructure/persistence/postgres/entities/fixture.orm-entity';
import { StageOrmEntity } from '@infrastructure/persistence/postgres/entities/stage.orm-entity';
import { EventBusService } from '@fas/shared';
import { StandingsService } from '@application/services/standings.service';
import { BracketAdvancementService } from '@application/services/bracket-advancement.service';
import { HybridService } from '@application/services/hybrid.service';
import { MatchEventNotificationPublisher } from '@application/services/match-event-notification.publisher';

describe('UpdateMatchHandler', () => {
  let handler: UpdateMatchHandler;
  let repo: any;
  let fixtureRepo: any;
  let stageRepo: any;
  let standings: any;
  let bracket: any;
  let hybrid: any;
  let eventBus: any;
  let goalNotifications: any;

  beforeEach(async () => {
    goalNotifications = {
      publishGoal: jest.fn().mockResolvedValue(undefined),
      publishResult: jest.fn().mockResolvedValue(undefined),
    };
    repo = { findOne: jest.fn(), preload: jest.fn(), save: jest.fn((e) => Promise.resolve(e)) };
    fixtureRepo = { findOne: jest.fn() };
    stageRepo = { findOne: jest.fn() };
    standings = { recalculate: jest.fn().mockResolvedValue(undefined) };
    bracket = { onMatchFinished: jest.fn().mockResolvedValue(undefined) };
    hybrid = {
      isGroupStageComplete: jest.fn().mockResolvedValue(false),
      generateKnockout: jest.fn().mockResolvedValue(null),
    };
    eventBus = { publish: jest.fn().mockResolvedValue(undefined) };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        UpdateMatchHandler,
        { provide: getRepositoryToken(MatchOrmEntity), useValue: repo },
        { provide: getRepositoryToken(FixtureOrmEntity), useValue: fixtureRepo },
        { provide: getRepositoryToken(StageOrmEntity), useValue: stageRepo },
        { provide: StandingsService, useValue: standings },
        { provide: BracketAdvancementService, useValue: bracket },
        { provide: HybridService, useValue: hybrid },
        { provide: EventBusService, useValue: eventBus },
        { provide: MatchEventNotificationPublisher, useValue: goalNotifications },
      ],
    }).compile();

    handler = module.get(UpdateMatchHandler);
  });

  it('throws NotFound when the match does not exist', async () => {
    repo.findOne.mockResolvedValue(null);
    await expect(
      handler.execute(new UpdateMatchCommand({ id: 'missing' } as any)),
    ).rejects.toBeInstanceOf(NotFoundException);
  });

  it('does not run finish side-effects when status is not newly FINISHED', async () => {
    repo.findOne.mockResolvedValue({ id: 'm-1', status: 'SCHEDULED' });
    repo.preload.mockResolvedValue({ id: 'm-1', status: 'LIVE', fixtureId: 'f-1' });

    await handler.execute(new UpdateMatchCommand({ id: 'm-1', status: 'LIVE' } as any));

    expect(standings.recalculate).not.toHaveBeenCalled();
    expect(bracket.onMatchFinished).not.toHaveBeenCalled();
    expect(eventBus.publish).not.toHaveBeenCalled();
  });

  it('recalculates standings and advances bracket when a match becomes FINISHED', async () => {
    repo.findOne.mockResolvedValue({ id: 'm-1', status: 'LIVE' });
    repo.preload.mockResolvedValue({ id: 'm-1', status: 'FINISHED', fixtureId: 'f-1' });
    fixtureRepo.findOne.mockResolvedValue({ id: 'f-1', stageId: 'st-1' });
    stageRepo.findOne.mockResolvedValue({
      id: 'st-1',
      stageType: 'KNOCKOUT',
      competitionId: 'c-1',
    });

    await handler.execute(new UpdateMatchCommand({ id: 'm-1', status: 'FINISHED' } as any));

    expect(standings.recalculate).toHaveBeenCalledWith('st-1');
    expect(bracket.onMatchFinished).toHaveBeenCalled();
    // not a group stage -> hybrid auto-transition not triggered
    expect(hybrid.generateKnockout).not.toHaveBeenCalled();
    // announces the result for other services (news-service)
    expect(eventBus.publish).toHaveBeenCalledWith(
      'match.finished',
      expect.objectContaining({ matchId: 'm-1', homeScore: expect.any(Number) }),
      'competitions-service',
    );
  });

  it('recalculates when a finished match score is corrected', async () => {
    repo.findOne.mockResolvedValue({
      id: 'm-1',
      status: 'FINISHED',
      fixtureId: 'f-1',
      homeScore: 1,
      awayScore: 0,
    });
    repo.preload.mockResolvedValue({
      id: 'm-1',
      status: 'FINISHED',
      fixtureId: 'f-1',
      homeScore: 1,
      awayScore: 1,
    });
    fixtureRepo.findOne.mockResolvedValue({ id: 'f-1', stageId: 'st-1' });

    await handler.execute(
      new UpdateMatchCommand({ id: 'm-1', status: 'FINISHED', awayScore: 1 } as any),
    );

    expect(standings.recalculate).toHaveBeenCalledWith('st-1');
    // A correction is not a new result announcement.
    expect(eventBus.publish).not.toHaveBeenCalled();
  });

  it('updates the final-result notification when a finished score is corrected', async () => {
    repo.findOne.mockResolvedValue({
      id: 'm-1',
      status: 'FINISHED',
      fixtureId: 'f-1',
      homeScore: 1,
      awayScore: 0,
    });
    repo.preload.mockResolvedValue({
      id: 'm-1',
      status: 'FINISHED',
      fixtureId: 'f-1',
      homeScore: 1,
      awayScore: 1,
    });
    fixtureRepo.findOne.mockResolvedValue({ id: 'f-1', stageId: 'st-1' });

    await handler.execute(
      new UpdateMatchCommand({ id: 'm-1', status: 'FINISHED', awayScore: 1 } as any),
    );

    expect(goalNotifications.publishResult).toHaveBeenCalledWith(
      expect.objectContaining({ id: 'm-1', awayScore: 1 }),
      'corrected',
    );
    // The original match.finished event must not be re-published.
    expect(eventBus.publish).not.toHaveBeenCalledWith(
      'match.finished',
      expect.anything(),
      expect.anything(),
    );
  });

  it('cancels the final-result notification when a finished match is reopened', async () => {
    repo.findOne.mockResolvedValue({
      id: 'm-1',
      status: 'FINISHED',
      fixtureId: 'f-1',
      homeScore: 1,
      awayScore: 0,
    });
    repo.preload.mockResolvedValue({
      id: 'm-1',
      status: 'LIVE',
      fixtureId: 'f-1',
      homeScore: 1,
      awayScore: 0,
    });
    fixtureRepo.findOne.mockResolvedValue({ id: 'f-1', stageId: 'st-1' });

    await handler.execute(new UpdateMatchCommand({ id: 'm-1', status: 'LIVE' } as any));

    expect(goalNotifications.publishResult).toHaveBeenCalledWith(
      expect.objectContaining({ id: 'm-1' }),
      'cancelled',
    );
  });

  it('recalculates both stages when a finished match is moved to another stage', async () => {
    repo.findOne.mockResolvedValue({
      id: 'm-1',
      status: 'FINISHED',
      fixtureId: 'f-old',
      homeScore: 2,
      awayScore: 0,
    });
    repo.preload.mockResolvedValue({
      id: 'm-1',
      status: 'FINISHED',
      fixtureId: 'f-new',
      homeScore: 2,
      awayScore: 0,
    });
    fixtureRepo.findOne.mockImplementation(async ({ where: { id } }: { where: { id: string } }) =>
      id === 'f-old' ? { id: 'f-old', stageId: 'st-old' } : { id: 'f-new', stageId: 'st-new' },
    );

    await handler.execute(
      new UpdateMatchCommand({ id: 'm-1', status: 'FINISHED', fixtureId: 'f-new' } as any),
    );

    expect(standings.recalculate).toHaveBeenCalledWith('st-new');
    expect(standings.recalculate).toHaveBeenCalledWith('st-old');
  });

  it('auto-generates the knockout when the last GROUP match finishes and the group stage is complete', async () => {
    repo.findOne.mockResolvedValue({ id: 'm-1', status: 'LIVE' });
    repo.preload.mockResolvedValue({ id: 'm-1', status: 'FINISHED', fixtureId: 'f-1' });
    fixtureRepo.findOne.mockResolvedValue({ id: 'f-1', stageId: 'st-g' });
    stageRepo.findOne.mockResolvedValue({ id: 'st-g', stageType: 'GROUP', competitionId: 'c-1' });
    hybrid.isGroupStageComplete.mockResolvedValue(true);

    await handler.execute(new UpdateMatchCommand({ id: 'm-1', status: 'FINISHED' } as any));

    expect(hybrid.isGroupStageComplete).toHaveBeenCalledWith('c-1');
    expect(hybrid.generateKnockout).toHaveBeenCalledWith('c-1');
  });

  it('does not generate the knockout when the group stage is not yet complete', async () => {
    repo.findOne.mockResolvedValue({ id: 'm-1', status: 'LIVE' });
    repo.preload.mockResolvedValue({ id: 'm-1', status: 'FINISHED', fixtureId: 'f-1' });
    fixtureRepo.findOne.mockResolvedValue({ id: 'f-1', stageId: 'st-g' });
    stageRepo.findOne.mockResolvedValue({ id: 'st-g', stageType: 'GROUP', competitionId: 'c-1' });
    hybrid.isGroupStageComplete.mockResolvedValue(false);

    await handler.execute(new UpdateMatchCommand({ id: 'm-1', status: 'FINISHED' } as any));

    expect(hybrid.generateKnockout).not.toHaveBeenCalled();
  });
});
