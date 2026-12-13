import { ExecutionContext, ForbiddenException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { EditorialScopeGuard } from './editorial-scope.guard';
import { EDITORIAL_SCOPE_KEY } from '../access/editorial-scope.interface';

const contextFor = (user: any, args: any = {}): ExecutionContext =>
  ({
    getHandler: () => ({}),
    getClass: () => ({}),
    getType: () => 'graphql',
    switchToHttp: () => ({ getRequest: () => ({ user }) }),
    getArgs: () => [args, {}, { req: { user } }, {}],
  }) as unknown as ExecutionContext;

jest.mock('@nestjs/graphql', () => ({
  GqlExecutionContext: {
    create: (ctx: ExecutionContext) => ({
      getContext: () => {
        const args = ctx.getArgs();
        return args[2];
      },
      getArgs: () => ctx.getArgs()[0] ?? {},
      getInfo: () => ({ fieldName: 'matchUpdate' }),
    }),
  },
}));

describe('EditorialScopeGuard', () => {
  const reflector = {
    getAllAndOverride: (key: string) => (key === EDITORIAL_SCOPE_KEY ? 'matchUpdate' : undefined),
  } as unknown as Reflector;
  const rbac = { getUserAccess: jest.fn() } as any;
  const resolver = {
    supports: jest.fn(() => true),
    resolve: jest.fn(
      async (): Promise<any> => ({
        entityType: 'match',
        entityId: 'match-1',
        countryCode: 'CM',
        competitionId: 'league-1',
      }),
    ),
  };

  beforeEach(() => {
    jest.clearAllMocks();
    rbac.getUserAccess.mockImplementation(async (sub: string) => ({
      userId: 'u1',
      cognitoSub: sub,
      roles:
        sub === 'admin'
          ? ['SUPER_ADMIN']
          : sub === 'operator'
            ? ['OPERATOR']
            : sub === 'league'
              ? ['EDITOR_LEAGUE']
              : ['EDITOR_COUNTRY'],
      scopes:
        sub === 'league'
          ? [{ id: 's1', scopeType: 'LEAGUE', competitionId: 'league-1' }]
          : [{ id: 's1', scopeType: 'COUNTRY', countryCode: 'CM' }],
      updatedAt: new Date().toISOString(),
    }));
  });

  it('allows SUPER_ADMIN without looking up scopes', async () => {
    const guard = new EditorialScopeGuard(reflector, rbac);
    await expect(
      guard.canActivate(contextFor({ sub: 'admin', role: 'SUPER_ADMIN' })),
    ).resolves.toBe(true);
  });

  it('allows OPERATOR globally', async () => {
    const guard = new EditorialScopeGuard(reflector, rbac);
    await expect(
      guard.canActivate(contextFor({ sub: 'operator', role: 'OPERATOR' })),
    ).resolves.toBe(true);
  });

  it('allows a country editor for the assigned country', async () => {
    const guard = new EditorialScopeGuard(reflector, rbac, resolver as any);
    await expect(
      guard.canActivate(contextFor({ sub: 'sub-1', role: 'EDITOR_COUNTRY' })),
    ).resolves.toBe(true);
  });

  it('denies a country editor outside the assigned country', async () => {
    rbac.getUserAccess.mockResolvedValue({
      userId: 'u1',
      cognitoSub: 'sub-1',
      roles: ['EDITOR_COUNTRY'],
      scopes: [{ id: 's1', scopeType: 'COUNTRY', countryCode: 'NG' }],
      updatedAt: new Date().toISOString(),
    });
    const guard = new EditorialScopeGuard(reflector, rbac, resolver as any);
    await expect(
      guard.canActivate(contextFor({ sub: 'sub-1', role: 'EDITOR_COUNTRY' })),
    ).rejects.toBeInstanceOf(ForbiddenException);
  });

  it('denies a league editor when only a country is resolved', async () => {
    resolver.resolve.mockResolvedValueOnce({ countryCode: 'CM', entityId: 'x' });
    const guard = new EditorialScopeGuard(reflector, rbac, resolver as any);
    await expect(
      guard.canActivate(contextFor({ sub: 'league', role: 'EDITOR_LEAGUE' })),
    ).rejects.toBeInstanceOf(ForbiddenException);
  });

  it('fails closed when the access cache has no user entry', async () => {
    rbac.getUserAccess.mockResolvedValue(null);
    const guard = new EditorialScopeGuard(reflector, rbac, resolver as any);
    await expect(
      guard.canActivate(contextFor({ sub: 'sub-1', role: 'EDITOR_COUNTRY' })),
    ).rejects.toBeInstanceOf(ForbiddenException);
  });

  it('denies a scoped editor when the resource scope cannot be resolved', async () => {
    resolver.resolve.mockResolvedValueOnce(null);
    const guard = new EditorialScopeGuard(reflector, rbac, resolver as any);
    await expect(
      guard.canActivate(contextFor({ sub: 'sub-1', role: 'EDITOR_COUNTRY' })),
    ).rejects.toBeInstanceOf(ForbiddenException);
  });

  it('supports a user holding both country and league roles', async () => {
    rbac.getUserAccess.mockResolvedValue({
      userId: 'u1',
      cognitoSub: 'sub-1',
      roles: ['EDITOR_COUNTRY', 'EDITOR_LEAGUE'],
      scopes: [
        { id: 's1', scopeType: 'COUNTRY', countryCode: 'CM' },
        { id: 's2', scopeType: 'LEAGUE', competitionId: 'league-1' },
      ],
      updatedAt: new Date().toISOString(),
    });
    const guard = new EditorialScopeGuard(reflector, rbac, resolver as any);
    await expect(
      guard.canActivate(contextFor({ sub: 'sub-1', role: 'EDITOR_COUNTRY' })),
    ).resolves.toBe(true);
  });

  it('denies a global resource to scoped editors', async () => {
    resolver.resolve.mockResolvedValueOnce({ global: true, entityType: 'news' });
    const guard = new EditorialScopeGuard(reflector, rbac, resolver as any);
    await expect(
      guard.canActivate(contextFor({ sub: 'sub-1', role: 'EDITOR_COUNTRY' })),
    ).rejects.toBeInstanceOf(ForbiddenException);
  });
});
