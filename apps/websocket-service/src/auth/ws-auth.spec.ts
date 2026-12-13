import { ForbiddenException } from '@nestjs/common';
import { assertCurrentAdmin, guardAsyncIterator, isAdmin } from './ws-auth';

describe('ws-auth authoritative access', () => {
  it('uses server roles, not the JWT claim role', () => {
    expect(isAdmin({ sub: 's', role: 'SUPER_ADMIN', roles: ['PUBLIC'] })).toBe(false);
    expect(isAdmin({ sub: 's', role: 'VIEWER', roles: ['ADMIN'] })).toBe(true);
  });

  it('denies a subscription when access was revoked', async () => {
    const access = {
      isUsable: jest.fn().mockResolvedValue(false),
      getAccess: jest.fn(),
    };
    await expect(
      assertCurrentAdmin(
        access as any,
        { user: { sub: 's', role: 'ADMIN', roles: ['ADMIN'] } },
        'stream',
      ),
    ).rejects.toBeInstanceOf(ForbiddenException);
  });

  it('denies a subscription when the current roles lost admin', async () => {
    const access = {
      isUsable: jest.fn().mockResolvedValue(true),
      getAccess: jest.fn().mockResolvedValue({ roles: ['EDITOR_COUNTRY'] }),
    };
    await expect(
      assertCurrentAdmin(
        access as any,
        { user: { sub: 's', role: 'ADMIN', roles: ['ADMIN'] } },
        'stream',
      ),
    ).rejects.toBeInstanceOf(ForbiddenException);
  });

  it('revalidates the current admin before yielding each event', async () => {
    const assertCurrent = jest.fn().mockResolvedValue(undefined);
    const source = {
      next: jest
        .fn()
        .mockResolvedValueOnce({ value: 'first', done: false })
        .mockResolvedValueOnce({ value: 'second', done: false }),
      return: jest.fn().mockResolvedValue({ value: undefined, done: true }),
    } as any;
    const iterator = guardAsyncIterator(source, assertCurrent);
    await expect(iterator.next()).resolves.toEqual({ value: 'first', done: false });
    await expect(iterator.next()).resolves.toEqual({ value: 'second', done: false });
    expect(assertCurrent).toHaveBeenCalledTimes(2);
  });
});
