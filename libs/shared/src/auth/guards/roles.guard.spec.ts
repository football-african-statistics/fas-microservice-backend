import { ExecutionContext } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { RolesGuard } from './roles.guard';

jest.mock('@nestjs/graphql', () => ({
  GqlExecutionContext: {
    create: (ctx: ExecutionContext) => ({
      getContext: () => ctx.getArgs()[2],
      getArgs: () => ctx.getArgs()[0] ?? {},
      getInfo: () => ({ fieldName: (ctx as any).operationName ?? 'unknown' }),
    }),
  },
}));

describe('RolesGuard', () => {
  let reflector: Reflector;
  const rbac = { getUserAccess: jest.fn() };
  const scopeRegistry = { supports: jest.fn(() => false), resolve: jest.fn() };

  const contextFor = (role: string, operationName = 'unknown'): ExecutionContext => {
    const user = { sub: 'sub-1', email: 'test@test.com', role, permissions: [] };
    const ctx = {
      getHandler: () => ({}),
      getClass: () => ({}),
      getType: () => 'graphql',
      getArgs: () => [{}, {}, { req: { user } }, {}],
      switchToHttp: () => ({ getRequest: () => ({ user }) }),
      operationName,
    };
    return ctx as unknown as ExecutionContext;
  };

  beforeEach(() => {
    jest.clearAllMocks();
    reflector = {
      getAllAndOverride: jest.fn(),
    } as unknown as Reflector;
    rbac.getUserAccess.mockResolvedValue({
      userId: 'u1',
      cognitoSub: 'sub-1',
      roles: ['PUBLIC'],
      scopes: [],
      updatedAt: new Date().toISOString(),
    });
  });

  it('allows access when no roles are required', async () => {
    (reflector.getAllAndOverride as jest.Mock).mockReturnValue(undefined);
    await expect(
      new RolesGuard(reflector, rbac as any).canActivate(contextFor('PUBLIC')),
    ).resolves.toBe(true);
  });

  it('allows SUPER_ADMIN from authoritative access', async () => {
    (reflector.getAllAndOverride as jest.Mock).mockReturnValue(['SUPER_ADMIN']);
    rbac.getUserAccess.mockResolvedValue({
      userId: 'u1',
      cognitoSub: 'sub-1',
      roles: ['SUPER_ADMIN'],
      scopes: [],
      updatedAt: '',
    });
    await expect(
      new RolesGuard(reflector, rbac as any).canActivate(contextFor('SUPER_ADMIN')),
    ).resolves.toBe(true);
  });

  it('denies a token role that is not present in authoritative access', async () => {
    (reflector.getAllAndOverride as jest.Mock).mockReturnValue(['SUPER_ADMIN']);
    await expect(
      new RolesGuard(reflector, rbac as any).canActivate(contextFor('SUPER_ADMIN')),
    ).resolves.toBe(false);
  });

  it('fails closed when the access cache is unavailable', async () => {
    (reflector.getAllAndOverride as jest.Mock).mockReturnValue(['CLUB_ADMIN']);
    rbac.getUserAccess.mockResolvedValue(null);
    await expect(
      new RolesGuard(reflector, rbac as any).canActivate(contextFor('CLUB_ADMIN')),
    ).resolves.toBe(false);
  });

  it('never lets a scoped editor perform an admin-only account link operation', async () => {
    (reflector.getAllAndOverride as jest.Mock).mockReturnValue(['SUPER_ADMIN', 'CLUB_ADMIN']);
    rbac.getUserAccess.mockResolvedValue({
      userId: 'u1',
      cognitoSub: 'sub-1',
      roles: ['EDITOR_COUNTRY'],
      scopes: [],
      updatedAt: '',
    });
    const guard = new RolesGuard(reflector, rbac as any, scopeRegistry as any);
    await expect(guard.canActivate(contextFor('EDITOR_COUNTRY', 'teamLinkUser'))).resolves.toBe(
      false,
    );
  });

  it('keeps legacy account-link access for CLUB_ADMIN', async () => {
    (reflector.getAllAndOverride as jest.Mock).mockReturnValue(['SUPER_ADMIN', 'CLUB_ADMIN']);
    rbac.getUserAccess.mockResolvedValue({
      userId: 'u1',
      cognitoSub: 'sub-1',
      roles: ['CLUB_ADMIN'],
      scopes: [],
      updatedAt: '',
    });
    const guard = new RolesGuard(reflector, rbac as any, scopeRegistry as any);
    await expect(guard.canActivate(contextFor('CLUB_ADMIN', 'teamLinkUser'))).resolves.toBe(true);
  });

  it('never lets a scoped editor execute a global-only mutation even if a resolver exists', async () => {
    (reflector.getAllAndOverride as jest.Mock).mockReturnValue(['SUPER_ADMIN']);
    rbac.getUserAccess.mockResolvedValue({
      userId: 'u1',
      cognitoSub: 'sub-1',
      roles: ['EDITOR_COUNTRY'],
      scopes: [{ id: 's1', scopeType: 'COUNTRY', countryCode: 'CM' }],
      updatedAt: new Date().toISOString(),
    });
    const guard = new RolesGuard(
      reflector,
      rbac as any,
      {
        supports: jest.fn(() => true),
        resolve: jest.fn(async () => ({ countryCode: 'CM', entityId: 'country-1' })),
      } as any,
    );

    await expect(guard.canActivate(contextFor('EDITOR_COUNTRY', 'countryDelete'))).resolves.toBe(
      false,
    );
    expect(((guard as any).scopeRegistry as { resolve: jest.Mock }).resolve).not.toHaveBeenCalled();
  });

  it('keeps global-only mutations available to operators', async () => {
    (reflector.getAllAndOverride as jest.Mock).mockReturnValue(['SUPER_ADMIN']);
    rbac.getUserAccess.mockResolvedValue({
      userId: 'u1',
      cognitoSub: 'sub-1',
      roles: ['OPERATOR'],
      scopes: [],
      updatedAt: new Date().toISOString(),
    });
    const guard = new RolesGuard(reflector, rbac as any, scopeRegistry as any);
    await expect(guard.canActivate(contextFor('OPERATOR', 'countryDelete'))).resolves.toBe(true);
  });
});
