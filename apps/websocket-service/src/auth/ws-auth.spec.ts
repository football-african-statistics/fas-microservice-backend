import { ForbiddenException } from '@nestjs/common';
import { assertCurrentAdmin, guardAsyncIterator, isAdmin, WsTokenVerifier } from './ws-auth';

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

  it('accepts an HMAC-signed token only when NODE_ENV=test and a secret is set', async () => {
    const jwt = require('jsonwebtoken');
    const previousEnv = process.env.NODE_ENV;
    const previousSecret = process.env.WS_AUTH_TEST_SECRET;
    process.env.NODE_ENV = 'test';
    process.env.WS_AUTH_TEST_SECRET = 'integration-test-secret';
    try {
      const verifier = new WsTokenVerifier('eu-west-3', undefined);
      const token = jwt.sign({ sub: 'sub-1', roles: ['FAN'] }, 'integration-test-secret', {
        algorithm: 'HS256',
      });
      await expect(verifier.verify(token)).resolves.toMatchObject({
        sub: 'sub-1',
        roles: ['FAN'],
      });
      await expect(verifier.verify(token + 'x')).rejects.toBeTruthy();
    } finally {
      process.env.NODE_ENV = previousEnv;
      if (previousSecret === undefined) delete process.env.WS_AUTH_TEST_SECRET;
      else process.env.WS_AUTH_TEST_SECRET = previousSecret;
    }
  });

  it('never enables the test verifier in production', () => {
    const previousEnv = process.env.NODE_ENV;
    const previousSecret = process.env.WS_AUTH_TEST_SECRET;
    process.env.NODE_ENV = 'production';
    process.env.WS_AUTH_TEST_SECRET = 'should-not-be-used';
    try {
      const verifier = new WsTokenVerifier('eu-west-3', undefined);
      expect(verifier.enabled).toBe(false);
    } finally {
      process.env.NODE_ENV = previousEnv;
      if (previousSecret === undefined) delete process.env.WS_AUTH_TEST_SECRET;
      else process.env.WS_AUTH_TEST_SECRET = previousSecret;
    }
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
