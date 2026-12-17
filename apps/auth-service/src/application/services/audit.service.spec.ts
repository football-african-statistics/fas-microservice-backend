import { AuditService } from './audit.service';
import { AuditLogOrmEntity } from '@infrastructure/persistence/postgres/entities/audit-log.orm-entity';

describe('AuditService', () => {
  const repo = {
    findOne: jest.fn(),
    save: jest.fn(),
    create: jest.fn((value) => value),
    createQueryBuilder: jest.fn(),
  };
  const service = () => new AuditService(repo as any);

  beforeEach(() => jest.clearAllMocks());

  it('writes the audit row once for a new event id', async () => {
    repo.findOne.mockResolvedValue(null);
    repo.save.mockResolvedValue(undefined);

    await service().record({
      eventId: 'event-1',
      actorSub: 'sub-1',
      actorRole: 'EDITOR_COUNTRY',
      action: 'playerUpdate',
      serviceName: 'teams-service',
      payload: { password: 'secret', playerId: 'p1' },
    });

    expect(repo.save).toHaveBeenCalledTimes(1);
    expect(repo.save.mock.calls[0][0]).toMatchObject({
      eventId: 'event-1',
      payloadJson: { password: '[redacted]', playerId: 'p1' },
    });
  });

  it('does not duplicate an event already delivered', async () => {
    repo.findOne.mockResolvedValue({ id: 'existing' });

    await service().record({
      eventId: 'event-1',
      actorSub: 'sub-1',
      actorRole: 'ADMIN',
      action: 'userDelete',
      serviceName: 'auth-service',
    });

    expect(repo.save).not.toHaveBeenCalled();
  });

  it('ignores a concurrent unique-key violation for the same event', async () => {
    repo.findOne.mockResolvedValue(null);
    repo.save.mockRejectedValue({ code: '23505', message: 'duplicate key' });

    await expect(
      service().record({
        eventId: 'event-1',
        actorSub: 'sub-1',
        actorRole: 'ADMIN',
        action: 'userDelete',
        serviceName: 'auth-service',
      }),
    ).resolves.toBeUndefined();
  });
});
