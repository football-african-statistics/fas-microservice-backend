import { NotificationResolver } from './notification.resolver';

describe('NotificationResolver', () => {
  const service = {
    findUserByCognitoSub: jest.fn(),
    getPreferences: jest.fn(),
    updatePreferences: jest.fn(),
    listForUser: jest.fn(),
    unreadCount: jest.fn(),
    markRead: jest.fn(),
  };
  const resolver = () => new NotificationResolver(service as any);

  beforeEach(() => {
    jest.clearAllMocks();
    service.findUserByCognitoSub.mockImplementation(async (sub: string) =>
      sub === 'sub-1' ? { id: 'user-1' } : null,
    );
    service.getPreferences.mockResolvedValue({
      goalsEnabled: true,
      resultsEnabled: true,
      leagueIds: [],
      clubIds: [],
      playerIds: [],
    });
    service.listForUser.mockResolvedValue([]);
    service.unreadCount.mockResolvedValue(0);
  });

  it('resolves the current user from the authenticated sub', async () => {
    await resolver().notificationPreferences({ sub: 'sub-1' });
    expect(service.findUserByCognitoSub).toHaveBeenCalledWith('sub-1');
    expect(service.getPreferences).toHaveBeenCalledWith('user-1');
  });

  it('rejects an identity that is not provisioned', async () => {
    await expect(resolver().notificationPreferences({ sub: 'unknown' })).rejects.toThrow(
      'User not provisioned',
    );
  });

  it('marks notifications read only for the current user', async () => {
    service.markRead.mockResolvedValue(true);
    await resolver().markNotificationRead('n-1', { sub: 'sub-1' });
    expect(service.markRead).toHaveBeenCalledWith('user-1', 'n-1');
  });

  it('returns durable history with the unread count', async () => {
    service.listForUser.mockResolvedValue([
      {
        id: 'n-1',
        type: 'GOAL',
        title: 'Goal',
        body: 'Goal',
        data: {},
        readAt: null,
        createdAt: new Date('2026-12-17T10:00:00Z'),
      },
    ]);
    service.unreadCount.mockResolvedValue(2);
    const result = await resolver().myNotifications({ sub: 'sub-1' }, 50);
    expect(result.unreadCount).toBe(2);
    expect(result.items[0]).toMatchObject({ id: 'n-1', unreadCount: 2 });
  });
});
