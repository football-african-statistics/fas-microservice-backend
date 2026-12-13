import { sanitizeAuditValue } from './audit.service';

describe('sanitizeAuditValue', () => {
  it('redacts camelCase and uppercase sensitive keys', () => {
    const value = sanitizeAuditValue({
      accessToken: 'a',
      refreshToken: 'b',
      newPassword: 'c',
      previousPassword: 'd',
      PASSWORD: 'e',
      nested: { idToken: 'f', clientSecret: 'g', apiSecret: 'h' },
    }) as Record<string, any>;

    expect(value).toEqual({
      accessToken: '[redacted]',
      refreshToken: '[redacted]',
      newPassword: '[redacted]',
      previousPassword: '[redacted]',
      PASSWORD: '[redacted]',
      nested: {
        idToken: '[redacted]',
        clientSecret: '[redacted]',
        apiSecret: '[redacted]',
      },
    });
  });
});
