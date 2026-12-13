import { CallHandler, ExecutionContext } from '@nestjs/common';
import { of, throwError } from 'rxjs';
import { AuditInterceptor } from './audit.interceptor';

jest.mock('@nestjs/graphql', () => ({
  GqlExecutionContext: {
    create: (ctx: ExecutionContext) => ({
      getInfo: () => ({ operation: { operation: 'mutation' }, fieldName: 'matchUpdate' }),
      getContext: () => ({ req: (ctx as any).req }),
      getArgs: () => ({ input: { id: 'm1', secret: 'value' } }),
    }),
  },
}));

describe('AuditInterceptor', () => {
  const context = {
    req: {
      user: { sub: 'sub-1', email: 'editor@test.com', role: 'EDITOR_COUNTRY' },
      editorialScope: { entityType: 'match', entityId: 'm1', countryCode: 'CM' },
    },
  } as any;
  const next = (observable: any): CallHandler => ({ handle: () => observable });

  it('persists success before emitting the mutation result', async () => {
    const audit = { record: jest.fn().mockResolvedValue(undefined) };
    const interceptor = new AuditInterceptor(audit as any);
    const result = interceptor.intercept(context, next(of({ ok: true })));
    await expect(result.toPromise()).resolves.toEqual({ ok: true });
    expect(audit.record).toHaveBeenCalledWith(
      expect.objectContaining({
        outcome: 'SUCCESS',
        action: 'matchUpdate',
        entityType: 'match',
        entityId: 'm1',
        countryCode: 'CM',
        payload: { input: { id: 'm1', secret: '[redacted]' } },
      }),
    );
  });

  it('propagates the original error and audits it', async () => {
    const audit = { record: jest.fn().mockResolvedValue(undefined) };
    const interceptor = new AuditInterceptor(audit as any);
    const error = Object.assign(new Error('denied'), { status: 403 });
    const result = interceptor.intercept(context, next(throwError(() => error)));
    await expect(result.toPromise()).rejects.toBe(error);
    await new Promise((resolve) => setImmediate(resolve));
    expect(audit.record).toHaveBeenCalledWith(
      expect.objectContaining({ outcome: 'DENIED', errorMessage: 'denied' }),
    );
  });

  it('propagates an audit persistence failure instead of a silent success', async () => {
    const audit = {
      record: jest.fn().mockRejectedValue(new Error('outbox down')),
    };
    const interceptor = new AuditInterceptor(audit as any);
    const result = interceptor.intercept(context, next(of({ ok: true })));
    await expect(result.toPromise()).rejects.toThrow('Audit persistence failed: outbox down');
  });
});
