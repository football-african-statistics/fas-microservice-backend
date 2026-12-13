import { UserAccessService } from './user-access.service';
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
  });

  it('fails closed when no authoritative snapshot exists', async () => {
    const svc = service();
    (svc as any).redis = redis;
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
    await expect(
      svc.assertCanAdministerUser('admin-sub', 'target', 'admin@test.com'),
    ).rejects.toThrow('Only SUPER_ADMIN can manage privileged accounts');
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
    await expect(
      svc.assertCanAdministerUser('admin-sub', 'admin', 'admin@test.com'),
    ).rejects.toThrow('Administrators cannot change their own scopes');
  });
});
