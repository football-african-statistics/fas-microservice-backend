import { AgentsCacheService, AGENTS_CACHE_VERSION_KEY } from './agents-cache.service';

describe('AgentsCacheService', () => {
  const redis = {
    get: jest.fn(),
    setex: jest.fn(),
    incr: jest.fn(),
    on: jest.fn(),
    connect: jest.fn().mockResolvedValue(undefined),
    disconnect: jest.fn(),
  };
  const service = () => {
    const cache = new AgentsCacheService();
    (cache as any).redis = redis;
    return cache;
  };

  beforeEach(() => jest.clearAllMocks());

  it('builds a stable key from filters and pagination', () => {
    const cache = service();
    const key = cache.listKey({
      page: 1,
      limit: 25,
      countryCode: 'eg',
      licenseStatus: 'licensed',
      name: ' Hassan ',
    });
    expect(key).toBe('fas:agents:list:p1|l25|nhassan|cEG|sLICENSED|t');
  });

  it('reads a versioned cached listing', async () => {
    redis.get
      .mockResolvedValueOnce('3')
      .mockResolvedValueOnce(JSON.stringify({ items: [{ id: 'a1' }] }));
    await expect(service().get('k')).resolves.toEqual({ items: [{ id: 'a1' }] });
    expect(redis.get).toHaveBeenCalledWith(`${AGENTS_CACHE_VERSION_KEY}`);
    expect(redis.get).toHaveBeenCalledWith('k:v3');
  });

  it('falls back to PostgreSQL on a miss, malformed payload or Redis error', async () => {
    redis.get.mockResolvedValueOnce('0').mockResolvedValueOnce(null);
    await expect(service().get('k')).resolves.toBeNull();
    redis.get.mockResolvedValueOnce('0').mockResolvedValueOnce('{bad');
    await expect(service().get('k')).resolves.toBeNull();
    redis.get.mockRejectedValueOnce(new Error('down'));
    await expect(service().get('k')).resolves.toBeNull();
  });

  it('writes the read model with a bounded TTL', async () => {
    redis.get.mockResolvedValueOnce('2');
    await service().set('k', { items: [] });
    expect(redis.setex).toHaveBeenCalledWith('k:v2', 600, JSON.stringify({ items: [] }));
  });

  it('invalidates all cached listings by bumping the version', async () => {
    await service().invalidate();
    expect(redis.incr).toHaveBeenCalledWith(AGENTS_CACHE_VERSION_KEY);
  });

  it('does not throw when Redis is unavailable', async () => {
    redis.setex.mockRejectedValue(new Error('read only'));
    await expect(service().set('k', [])).resolves.toBeUndefined();
    redis.incr.mockRejectedValue(new Error('read only'));
    await expect(service().invalidate()).resolves.toBeUndefined();
  });
});
