import { formatError, isTransientNetworkError } from './error-utils';

describe('error-utils', () => {
  it('keeps an empty AggregateError from becoming a blank log message', () => {
    const error = new AggregateError([new Error('read ECONNRESET')], '');

    const formatted = formatError(error);

    expect(formatted).toContain('AggregateError');
    expect(formatted).toContain('read ECONNRESET');
    expect(isTransientNetworkError(error)).toBe(true);
  });

  it('includes nested cause and error code', () => {
    const error = new Error('request failed', { cause: new Error('socket hang up') });
    (error as any).code = 'ECONNRESET';

    expect(formatError(error)).toContain('request failed');
    expect(formatError(error)).toContain('socket hang up');
    expect(formatError(error)).toContain('ECONNRESET');
  });

  it('does not classify an ordinary document failure as transient', () => {
    expect(isTransientNetworkError(new Error('Document has no readable pages'))).toBe(false);
  });
});
