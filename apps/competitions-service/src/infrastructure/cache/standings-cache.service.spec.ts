import { StandingsCacheService } from './standings-cache.service';

describe('StandingsCacheService', () => {
  const redis = {
    get: jest.fn(),
    setex: jest.fn(),
    del: jest.fn(),
    incr: jest.fn(),
    eval: jest.fn(),
    on: jest.fn(),
    connect: jest.fn().mockResolvedValue(undefined),
    disconnect: jest.fn(),
  };

  const service = () => {
    const cache = new StandingsCacheService();
    (cache as any).redis = redis;
    return cache;
  };

  beforeEach(() => jest.clearAllMocks());

  it('reads a cached standings array', async () => {
    redis.get.mockResolvedValue(JSON.stringify([{ teamId: 't1', points: 3 }]));
    await expect(service().get('st-1')).resolves.toEqual([{ teamId: 't1', points: 3 }]);
    expect(redis.get).toHaveBeenCalledWith('fas:standings:st-1');
  });

  it('falls back to PostgreSQL when the cache is empty or malformed', async () => {
    redis.get.mockResolvedValueOnce(null);
    await expect(service().get('st-1')).resolves.toBeNull();
    redis.get.mockResolvedValueOnce('{bad json');
    await expect(service().get('st-1')).resolves.toBeNull();
  });

  it('falls back to PostgreSQL when Redis throws', async () => {
    redis.get.mockRejectedValue(new Error('redis down'));
    await expect(service().get('st-1')).resolves.toBeNull();
  });

  it('writes the read model with a bounded TTL', async () => {
    await service().set('st-1', [{ teamId: 't1', points: 3 }]);
    expect(redis.setex).toHaveBeenCalledWith(
      'fas:standings:st-1',
      300,
      JSON.stringify([{ teamId: 't1', points: 3 }]),
    );
  });

  it('invalidates only the changed stage and bumps its version', async () => {
    await service().invalidate('st-1');
    expect(redis.incr).toHaveBeenCalledWith('fas:standings:version:st-1');
    expect(redis.del).toHaveBeenCalledWith('fas:standings:st-1');
    expect(redis.del).toHaveBeenCalledTimes(1);
  });

  it('does not restore a stale read after an invalidation raced the query', async () => {
    redis.eval.mockResolvedValue(0);

    await expect(service().setIfVersion('st-1', [{ teamId: 'old', points: 3 }], 1)).resolves.toBe(
      false,
    );
    expect(redis.setex).not.toHaveBeenCalled();
  });

  it('atomically writes the read model when no invalidation raced the query', async () => {
    redis.eval.mockResolvedValue(1);

    await expect(service().setIfVersion('st-1', [{ teamId: 't1', points: 3 }], 1)).resolves.toBe(
      true,
    );
    expect(redis.eval).toHaveBeenCalledWith(
      expect.stringContaining('SETEX'),
      2,
      'fas:standings:st-1',
      'fas:standings:version:st-1',
      '1',
      '300',
      JSON.stringify([{ teamId: 't1', points: 3 }]),
    );
  });

  it('does not throw when cache writes fail', async () => {
    redis.setex.mockRejectedValue(new Error('read only'));
    await expect(service().set('st-1', [])).resolves.toBeUndefined();
    redis.del.mockRejectedValue(new Error('read only'));
    await expect(service().invalidate('st-1')).resolves.toBeUndefined();
  });
});
