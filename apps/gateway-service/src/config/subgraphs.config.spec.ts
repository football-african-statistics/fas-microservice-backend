describe('Subgraphs Config', () => {
  beforeEach(() => {
    jest.resetModules();
    delete process.env.AUTH_SERVICE_URL;
    delete process.env.GEOGRAPHY_SERVICE_URL;
    delete process.env.TEAMS_SERVICE_URL;
    delete process.env.MEMBERSHIP_SERVICE_URL;
    delete process.env.COMPETITIONS_SERVICE_URL;
    delete process.env.DATA_INGESTION_SERVICE_URL;
    delete process.env.NEWS_SERVICE_URL;
    delete process.env.FASCAST_SERVICE_URL;
  });

  it('should have 8 subgraphs configured', () => {
    const { subgraphs } = require('./subgraphs.config');
    expect(subgraphs).toHaveLength(8);
  });

  it('should use default URLs when env vars are not set', () => {
    const { subgraphs } = require('./subgraphs.config');
    const names = subgraphs.map((s: any) => s.name);
    expect(names).toEqual([
      'auth',
      'geography',
      'teams',
      'membership',
      'competitions',
      'data-ingestion',
      'news',
      'fascast',
    ]);

    expect(subgraphs[0].url).toBe('http://localhost:3001/graphql');
    expect(subgraphs[1].url).toBe('http://localhost:3000/graphql');
    expect(subgraphs[2].url).toBe('http://localhost:3002/graphql');
    expect(subgraphs[3].url).toBe('http://localhost:3003/graphql');
    expect(subgraphs[4].url).toBe('http://localhost:3004/graphql');
    expect(subgraphs[5].url).toBe('http://localhost:3005/graphql');
    expect(subgraphs[6].url).toBe('http://localhost:3007/graphql');
    expect(subgraphs[7].url).toBe('http://localhost:3008/graphql');
  });

  it('should use env vars when defined', () => {
    process.env.AUTH_SERVICE_URL = 'http://auth:3001/graphql';
    process.env.MEMBERSHIP_SERVICE_URL = 'http://membership:3003/graphql';

    const { subgraphs } = require('./subgraphs.config');
    expect(subgraphs[0].url).toBe('http://auth:3001/graphql');
    expect(subgraphs[3].url).toBe('http://membership:3003/graphql');
  });

  it('should mark all subgraphs as not required', () => {
    const { subgraphs } = require('./subgraphs.config');
    subgraphs.forEach((s: any) => {
      expect(s.required).toBe(false);
    });
  });
});
