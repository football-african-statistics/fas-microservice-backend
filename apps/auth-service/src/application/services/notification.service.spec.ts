import { NotificationService } from './notification.service';

describe('NotificationService', () => {
  const preference = {
    userId: 'user-1',
    goalsEnabled: true,
    resultsEnabled: true,
    leagueIds: ['comp-1'],
    clubIds: ['team-1'],
    playerIds: ['player-1'],
  };
  const preferenceRepo = {
    findOne: jest.fn(),
    find: jest.fn(),
    delete: jest.fn(),
    create: jest.fn((value) => ({ ...value })),
    save: jest.fn(async (value) => ({ id: 'pref-1', ...value })),
    merge: jest.fn((current, patch) => ({ ...current, ...patch })),
  };
  const notificationRepo = {
    find: jest.fn(),
    findOne: jest.fn(),
    count: jest.fn(),
    update: jest.fn(),
    delete: jest.fn(),
    create: jest.fn((value) => value),
    save: jest.fn(async (value) => ({ id: 'notification-1', ...value })),
  };
  const userRepo = {
    findOne: jest.fn(),
    find: jest.fn(async () => [{ id: 'user-1', cognitoSub: 'sub-1', isActive: true }]),
  };
  const service = () =>
    new NotificationService(preferenceRepo as any, notificationRepo as any, userRepo as any);

  beforeEach(() => {
    jest.clearAllMocks();
    preferenceRepo.findOne.mockReset().mockResolvedValue(null);
    preferenceRepo.find.mockReset().mockResolvedValue([preference]);
    preferenceRepo.save
      .mockReset()
      .mockImplementation(async (value) => ({ id: 'pref-1', ...value }));
    notificationRepo.findOne.mockReset().mockResolvedValue(null);
    notificationRepo.count.mockReset().mockResolvedValue(1);
    notificationRepo.update.mockReset().mockResolvedValue({ affected: 1 });
    notificationRepo.save
      .mockReset()
      .mockImplementation(async (value) => ({ id: 'notification-1', ...value }));
    userRepo.findOne.mockReset();
    userRepo.find
      .mockReset()
      .mockResolvedValue([{ id: 'user-1', cognitoSub: 'sub-1', isActive: true }]);
  });

  it('creates default preferences on first read', async () => {
    const svc = service();
    const result = await svc.getPreferences('user-1');
    expect(preferenceRepo.create).toHaveBeenCalledWith({
      userId: 'user-1',
      goalsEnabled: true,
      resultsEnabled: true,
      leagueIds: [],
      clubIds: [],
      playerIds: [],
    });
    expect(result).toMatchObject({ userId: 'user-1', goalsEnabled: true });
  });

  it('normalizes targets and does not overwrite omitted fields', async () => {
    preferenceRepo.findOne.mockResolvedValue({ ...preference });
    const svc = service();
    const result = await svc.updatePreferences('user-1', {
      goalsEnabled: false,
      clubIds: ['team-1', 'team-1', ' team-2 '],
    });
    expect(result).toMatchObject({
      goalsEnabled: false,
      resultsEnabled: true,
      clubIds: ['team-1', 'team-2'],
    });
  });

  it('fans out a goal to a matching user and persists one notification', async () => {
    const svc = service();
    const result = await svc.fanout({
      eventId: 'goal-1',
      type: 'GOAL',
      title: 'Goal',
      body: 'Goal scored',
      matchId: 'match-1',
      competitionId: 'comp-1',
      teamId: 'team-1',
      playerId: 'player-1',
      occurredAt: new Date().toISOString(),
    });

    expect(result).toEqual({ delivered: 1, recipients: ['sub-1'] });
    expect(preferenceRepo.find).toHaveBeenCalledWith({ where: { goalsEnabled: true } });
    expect(notificationRepo.create).toHaveBeenCalledWith(
      expect.objectContaining({ userId: 'user-1', eventId: 'goal-1', type: 'GOAL' }),
    );
  });

  it('skips disabled notification types', async () => {
    preferenceRepo.find.mockResolvedValue([{ ...preference, goalsEnabled: false }]);
    const svc = service();
    const result = await svc.fanout({
      eventId: 'goal-1',
      type: 'GOAL',
      title: 'Goal',
      body: 'Goal scored',
      matchId: 'match-1',
      competitionId: 'comp-1',
      occurredAt: new Date().toISOString(),
    });
    expect(result.delivered).toBe(0);
    expect(notificationRepo.save).not.toHaveBeenCalled();
  });

  it('does not broadcast when no target is configured', async () => {
    preferenceRepo.find.mockResolvedValue([
      { ...preference, leagueIds: [], clubIds: [], playerIds: [] },
    ]);
    const svc = service();
    const result = await svc.fanout({
      eventId: 'result-1',
      type: 'RESULT',
      title: 'Result',
      body: 'Full time',
      matchId: 'match-1',
      competitionId: 'comp-1',
      occurredAt: new Date().toISOString(),
    });
    expect(result.delivered).toBe(0);
  });

  it('treats duplicate delivery as idempotent', async () => {
    notificationRepo.save.mockRejectedValue({ code: '23505' });
    const svc = service();
    const result = await svc.fanout({
      eventId: 'goal-1',
      type: 'GOAL',
      title: 'Goal',
      body: 'Goal scored',
      matchId: 'match-1',
      competitionId: 'comp-1',
      occurredAt: new Date().toISOString(),
    });
    expect(result.delivered).toBe(0);
  });

  it('updates an existing notification without duplicating unread state', async () => {
    notificationRepo.findOne.mockResolvedValue({
      id: 'n-existing',
      userId: 'user-1',
      eventId: 'goal-1',
      readAt: null,
    });
    const svc = service();
    const result = await svc.fanout({
      eventId: 'goal-1',
      type: 'GOAL',
      title: 'Goal corrected',
      body: "Goal corrected · NPFL · 60'",
      matchId: 'match-1',
      competitionId: 'comp-1',
      teamId: 'team-1',
      playerId: 'player-1',
      occurredAt: new Date().toISOString(),
      update: true,
    });

    expect(result).toEqual({ delivered: 1, recipients: ['sub-1'] });
    expect(notificationRepo.update).toHaveBeenCalledWith(
      { id: 'n-existing' },
      expect.objectContaining({
        title: 'Goal corrected',
        body: expect.stringContaining('60'),
      }),
    );
    expect(notificationRepo.save).not.toHaveBeenCalled();
  });

  it('creates a notification for a newly matching recipient on a correction', async () => {
    notificationRepo.findOne.mockResolvedValue(null);
    const svc = service();
    const result = await svc.fanout({
      eventId: 'goal-1',
      type: 'GOAL',
      title: 'Goal corrected',
      body: 'Goal corrected',
      matchId: 'match-1',
      competitionId: 'comp-1',
      teamId: 'team-1',
      occurredAt: new Date().toISOString(),
      update: true,
    });
    expect(result).toEqual({ delivered: 1, recipients: ['sub-1'] });
    expect(notificationRepo.save).toHaveBeenCalledWith(
      expect.objectContaining({ eventId: 'goal-1', title: 'Goal corrected' }),
    );
  });

  it('delivers a result to followers of either participating club', async () => {
    preferenceRepo.find.mockResolvedValue([
      {
        ...preference,
        leagueIds: [],
        clubIds: ['away-team'],
        playerIds: [],
      },
    ]);
    const svc = service();
    const result = await svc.fanout({
      eventId: 'result-1',
      type: 'RESULT',
      title: 'Full time',
      body: 'Full time',
      matchId: 'match-1',
      competitionId: 'comp-1',
      teamId: 'home-team',
      teamIds: ['home-team', 'away-team'],
      occurredAt: new Date().toISOString(),
    });
    expect(result).toEqual({ delivered: 1, recipients: ['sub-1'] });
  });

  it('marks only the current user notification as read', async () => {
    const svc = service();
    await expect(svc.markRead('user-1', 'n-1')).resolves.toBe(true);
    expect(notificationRepo.update).toHaveBeenCalledWith(
      { id: 'n-1', userId: 'user-1' },
      { readAt: expect.any(Date) },
    );
  });

  it('purges preferences and notifications for a deleted account', async () => {
    const svc = service();
    await svc.deleteAllForUser('user-1');
    expect(notificationRepo.delete).toHaveBeenCalledWith({ userId: 'user-1' });
    expect(preferenceRepo.delete).toHaveBeenCalledWith({ userId: 'user-1' });
  });
});
