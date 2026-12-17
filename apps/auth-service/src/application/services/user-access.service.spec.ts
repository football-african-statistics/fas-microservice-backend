import { USER_ACCESS_TTL_SECONDS, UserAccessService } from './user-access.service';
import { UserScopeType } from '@infrastructure/persistence/postgres/entities/user-scope.orm-entity';

describe('UserAccessService', () => {
  const user = {
    id: 'user-1',
    cognitoSub: 'sub-1',
    email: 'user@test.com',
    isActive: true,
  };
  const userRepo = {
    findOne: jest.fn(async () => user),
    find: jest.fn(async () => [user]),
    update: jest.fn(),
  };
  const scopeRepo = {
    find: jest.fn(async () => []),
    findOne: jest.fn(),
    create: jest.fn((value) => value),
    save: jest.fn(async (value) => ({ id: 'scope-1', ...value })),
    delete: jest.fn(),
  };
  const userRoleRepo = {
    find: jest.fn(async () => [
      { role: { code: 'EDITOR_COUNTRY' } },
      { role: { code: 'EDITOR_LEAGUE' } },
    ]),
  };
  const redis = {
    get: jest.fn(async (_key?: string): Promise<string | null> => null),
    setex: jest.fn(async () => 'OK'),
    set: jest.fn(async () => 'OK'),
    del: jest.fn(async () => 1),
    incr: jest.fn(async () => 1),
    on: jest.fn(),
    connect: jest.fn(async () => undefined),
  };
  const config = { get: jest.fn() };

  const service = () =>
    new UserAccessService(userRepo as any, scopeRepo as any, userRoleRepo as any, config as any);

  beforeEach(() => {
    jest.clearAllMocks();
    userRepo.findOne.mockResolvedValue(user);
    userRoleRepo.find.mockResolvedValue([
      { role: { code: 'EDITOR_COUNTRY' } },
      { role: { code: 'EDITOR_LEAGUE' } },
    ]);
    scopeRepo.find.mockResolvedValue([]);
    redis.get.mockResolvedValue(null);
    redis.set.mockResolvedValue('OK');
    redis.incr.mockResolvedValue(1);
    redis.del.mockResolvedValue(1);
  });

  it('fails closed when no authoritative snapshot exists', async () => {
    const svc = service();
    (svc as any).redis = redis;
    await expect(svc.getAccess('sub-1')).resolves.toBeNull();
  });

  it('accepts a current version 0 snapshot without an epoch key', async () => {
    const svc = service();
    (svc as any).redis = redis;
    redis.get.mockImplementation(async (key: string) => {
      if (key.endsWith('version:sub-1') || key.endsWith('revoked:sub-1')) return null;
      return JSON.stringify({
        userId: 'user-1',
        cognitoSub: 'sub-1',
        roles: ['EDITOR_COUNTRY'],
        scopes: [{ id: 's1', scopeType: 'COUNTRY', countryCode: 'MA' }],
        version: 0,
        // Deliberately older than the legacy five-minute window: version 0 is
        // the current format and must not be treated as a legacy snapshot.
        updatedAt: new Date(Date.now() - 30 * 60 * 1000).toISOString(),
      });
    });
    await expect(svc.getAccess('sub-1')).resolves.toMatchObject({
      roles: ['EDITOR_COUNTRY'],
      scopes: [{ id: 's1', scopeType: 'COUNTRY', countryCode: 'MA' }],
    });
  });

  it('rejects an unversioned legacy snapshot when an epoch exists', async () => {
    const svc = service();
    (svc as any).redis = redis;
    redis.get.mockImplementation(async (key: string) => {
      if (key.endsWith('version:sub-1')) return '0';
      if (key.endsWith('revoked:sub-1')) return null;
      return JSON.stringify({
        userId: 'user-1',
        cognitoSub: 'sub-1',
        roles: ['EDITOR_COUNTRY'],
        scopes: [],
        updatedAt: new Date().toISOString(),
      });
    });
    await expect(svc.getAccess('sub-1')).resolves.toBeNull();
  });

  it('rejects snapshots with a stale authorization version', async () => {
    const svc = service();
    (svc as any).redis = redis;
    redis.get.mockImplementation(async (key: string) => {
      if (key.endsWith('version:sub-1')) return '2';
      if (key.endsWith('revoked:sub-1')) return null;
      return JSON.stringify({
        userId: 'user-1',
        cognitoSub: 'sub-1',
        roles: ['ADMIN'],
        scopes: [],
        version: 1,
        updatedAt: new Date().toISOString(),
      });
    });
    await expect(svc.getAccess('sub-1')).resolves.toBeNull();
  });

  it('bumps the epoch and removes the snapshot on invalidation', async () => {
    const svc = service();
    (svc as any).redis = redis;
    await svc.invalidate('user-1');
    expect(redis.incr).toHaveBeenCalledWith('rbac:user_access:version:sub-1');
    expect(redis.del).toHaveBeenCalledWith('rbac:user_access:sub-1');
  });

  it('forbids an ADMIN from managing a privileged target account', async () => {
    const svc = service();
    (svc as any).redis = redis;
    jest.spyOn(svc, 'resolveAccess').mockResolvedValue({
      userId: 'admin',
      cognitoSub: 'admin-sub',
      roles: ['ADMIN'],
      scopes: [],
      updatedAt: '',
    });
    userRepo.findOne.mockResolvedValue({ ...user, id: 'target', email: 'target@test.com' });
    jest.spyOn(svc, 'refreshUser').mockResolvedValue({
      userId: 'target',
      cognitoSub: 'target-sub',
      roles: ['SUPER_ADMIN'],
      scopes: [],
      updatedAt: '',
    });
    await expect(svc.assertCanAdministerUser('admin-sub', 'target')).rejects.toThrow(
      'Only SUPER_ADMIN can manage privileged accounts',
    );
  });

  it('forbids administrators from changing their own scopes', async () => {
    const svc = service();
    (svc as any).redis = redis;
    jest.spyOn(svc, 'resolveAccess').mockResolvedValue({
      userId: 'admin',
      cognitoSub: 'admin-sub',
      roles: ['ADMIN'],
      scopes: [],
      updatedAt: '',
    });
    userRepo.findOne.mockResolvedValue({ ...user, id: 'admin', email: 'admin@test.com' });
    await expect(svc.assertCanAdministerUser('admin-sub', 'admin')).rejects.toThrow(
      'Administrators cannot change their own scopes',
    );
  });

  it('uses the authoritative actor id, not a spoofed email, for the self-check', async () => {
    const svc = service();
    (svc as any).redis = redis;
    jest.spyOn(svc, 'resolveAccess').mockResolvedValue({
      userId: 'admin',
      cognitoSub: 'admin-sub',
      roles: ['ADMIN'],
      scopes: [],
      updatedAt: '',
    });
    // The actor's token email can be stale; the authoritative account id is
    // what protects against self-assigning a privileged scope.
    userRepo.findOne.mockResolvedValue({ ...user, id: 'admin', email: 'other@test.com' });
    await expect(svc.assertCanAdministerUser('admin-sub', 'admin')).rejects.toThrow(
      'Administrators cannot change their own scopes',
    );
  });

  it('provisions a version 0 snapshot and epoch marker on first refresh', async () => {
    const svc = service();
    (svc as any).redis = redis;
    redis.set.mockResolvedValue('OK');

    const access = await svc.refreshUser('user-1');

    expect(access).toMatchObject({ userId: 'user-1', version: 0 });
    expect(redis.set).toHaveBeenCalledWith('rbac:user_access:version:sub-1', '0', 'NX');
    expect(redis.setex).toHaveBeenCalledWith(
      'rbac:user_access:sub-1',
      USER_ACCESS_TTL_SECONDS,
      expect.stringContaining('"version":0'),
    );
  });
});
