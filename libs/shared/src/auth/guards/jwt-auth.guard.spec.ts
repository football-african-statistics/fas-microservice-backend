import { ExecutionContext, UnauthorizedException } from '@nestjs/common';
import { JwtAuthGuard } from './jwt-auth.guard';

jest.mock('@nestjs/graphql', () => ({
  GqlExecutionContext: {
    create: (ctx: ExecutionContext) => ({
      getContext: () => ({ req: (ctx as any).req }),
    }),
  },
}));

describe('JwtAuthGuard', () => {
  const contextFor = (req: any): ExecutionContext =>
    ({ switchToHttp: () => ({ getRequest: () => req }) }) as unknown as ExecutionContext;

  it('rejects a valid token when the authoritative cache has no access', async () => {
    const guard = new JwtAuthGuard({ isUsable: jest.fn().mockResolvedValue(false) } as any);
    jest
      .spyOn(Object.getPrototypeOf(JwtAuthGuard.prototype), 'canActivate')
      .mockResolvedValue(true);
    const req = { user: { sub: 'sub-1', role: 'SUPER_ADMIN' } };
    await expect(guard.canActivate(contextFor(req))).rejects.toBeInstanceOf(UnauthorizedException);
  });

  it('allows a user whose authoritative snapshot is active', async () => {
    const guard = new JwtAuthGuard({ isUsable: jest.fn().mockResolvedValue(true) } as any);
    jest
      .spyOn(Object.getPrototypeOf(JwtAuthGuard.prototype), 'canActivate')
      .mockResolvedValue(true);
    const req = { user: { sub: 'sub-1', role: 'SUPER_ADMIN' } };
    await expect(guard.canActivate(contextFor(req))).resolves.toBe(true);
  });
});
