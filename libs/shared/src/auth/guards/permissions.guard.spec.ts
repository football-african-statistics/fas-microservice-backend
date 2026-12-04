import { ExecutionContext } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { PermissionsGuard } from './permissions.guard';
import { RbacService } from '../rbac/rbac.service';

// Mock @nestjs/graphql to avoid the actual GqlExecutionContext
jest.mock('@nestjs/graphql', () => ({
  GqlExecutionContext: {
    create: (ctx: ExecutionContext) => ({
      getContext: () => {
        const args = ctx.getArgs();
        // In GraphQL, args[2] is the context object
        return args[2];
      },
    }),
  },
}));

describe('PermissionsGuard', () => {
  let guard: PermissionsGuard;
  let reflector: Reflector;
  let rbacService: Partial<RbacService>;

  beforeEach(() => {
    reflector = new Reflector();
    rbacService = {
      hasAllPermissions: jest.fn(),
    };
    guard = new PermissionsGuard(reflector, rbacService as RbacService);
  });

  const mockContext = (role: string): ExecutionContext => {
    const user = { sub: '123', email: 'test@test.com', role, permissions: [] };
    return {
      getHandler: () => ({}),
      getClass: () => ({}),
      getType: () => 'graphql',
      getArgs: () => [{}, {}, { req: { user } }, {}],
      switchToHttp: () => ({ getRequest: () => ({ user }) }),
    } as unknown as ExecutionContext;
  };

  it('should allow access when no permissions are required', async () => {
    jest.spyOn(reflector, 'getAllAndOverride').mockReturnValue(undefined);
    const result = await guard.canActivate(mockContext('PUBLIC'));
    expect(result).toBe(true);
  });

  it('should allow SUPER_ADMIN for any permission', async () => {
    jest.spyOn(reflector, 'getAllAndOverride').mockReturnValue(['players:create']);
    (rbacService.hasAllPermissions as jest.Mock).mockResolvedValue(true);

    const result = await guard.canActivate(mockContext('SUPER_ADMIN'));
    expect(result).toBe(true);
    expect(rbacService.hasAllPermissions).toHaveBeenCalledWith('SUPER_ADMIN', ['players:create']);
  });

  it('should allow CLUB_ADMIN for players:create', async () => {
    jest.spyOn(reflector, 'getAllAndOverride').mockReturnValue(['players:create']);
    (rbacService.hasAllPermissions as jest.Mock).mockResolvedValue(true);

    const result = await guard.canActivate(mockContext('CLUB_ADMIN'));
    expect(result).toBe(true);
  });

  it('should deny PUBLIC for players:create', async () => {
    jest.spyOn(reflector, 'getAllAndOverride').mockReturnValue(['players:create']);
    (rbacService.hasAllPermissions as jest.Mock).mockResolvedValue(false);

    const result = await guard.canActivate(mockContext('PUBLIC'));
    expect(result).toBe(false);
  });

  it('should deny when user lacks one of multiple required permissions', async () => {
    jest.spyOn(reflector, 'getAllAndOverride').mockReturnValue(['players:create', 'players:delete']);
    (rbacService.hasAllPermissions as jest.Mock).mockResolvedValue(false);

    const result = await guard.canActivate(mockContext('CLUB_ADMIN'));
    expect(result).toBe(false);
  });
});
