import { ExecutionContext } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { RolesGuard } from './roles.guard';

// Mock @nestjs/graphql to avoid the actual GqlExecutionContext
jest.mock('@nestjs/graphql', () => ({
  GqlExecutionContext: {
    create: (ctx: ExecutionContext) => ({
      getContext: () => {
        const args = ctx.getArgs();
        return args[2];
      },
    }),
  },
}));

describe('RolesGuard', () => {
  let guard: RolesGuard;
  let reflector: Reflector;

  beforeEach(() => {
    reflector = new Reflector();
    guard = new RolesGuard(reflector);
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

  it('should allow access when no roles are required', () => {
    jest.spyOn(reflector, 'getAllAndOverride').mockReturnValue(undefined);
    expect(guard.canActivate(mockContext('PUBLIC'))).toBe(true);
  });

  it('should allow SUPER_ADMIN when @Roles("SUPER_ADMIN") is set', () => {
    jest.spyOn(reflector, 'getAllAndOverride').mockReturnValue(['SUPER_ADMIN']);
    expect(guard.canActivate(mockContext('SUPER_ADMIN'))).toBe(true);
  });

  it('should allow CLUB_ADMIN when @Roles("SUPER_ADMIN", "CLUB_ADMIN") is set', () => {
    jest.spyOn(reflector, 'getAllAndOverride').mockReturnValue(['SUPER_ADMIN', 'CLUB_ADMIN']);
    expect(guard.canActivate(mockContext('CLUB_ADMIN'))).toBe(true);
  });

  it('should deny PUBLIC when @Roles("SUPER_ADMIN") is set', () => {
    jest.spyOn(reflector, 'getAllAndOverride').mockReturnValue(['SUPER_ADMIN']);
    expect(guard.canActivate(mockContext('PUBLIC'))).toBe(false);
  });

  it('should deny COACH when @Roles("SUPER_ADMIN", "CLUB_ADMIN") is set', () => {
    jest.spyOn(reflector, 'getAllAndOverride').mockReturnValue(['SUPER_ADMIN', 'CLUB_ADMIN']);
    expect(guard.canActivate(mockContext('COACH'))).toBe(false);
  });

  it('should allow REFEREE when @Roles("SUPER_ADMIN", "REFEREE") is set', () => {
    jest.spyOn(reflector, 'getAllAndOverride').mockReturnValue(['SUPER_ADMIN', 'REFEREE']);
    expect(guard.canActivate(mockContext('REFEREE'))).toBe(true);
  });
});
