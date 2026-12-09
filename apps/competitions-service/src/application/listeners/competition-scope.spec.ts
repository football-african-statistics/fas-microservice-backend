import { IngestionEventListener } from './ingestion-event.listener';

describe('IngestionEventListener competition scope', () => {
  const makeListener = (existing: any = null) => {
    const listener: any = Object.create(IngestionEventListener.prototype);
    const qb = {
      where: jest.fn().mockReturnThis(),
      andWhere: jest.fn().mockReturnThis(),
      getOne: jest.fn().mockResolvedValue(existing),
    };
    listener.competitionRepo = {
      createQueryBuilder: jest.fn().mockReturnValue(qb),
      create: jest.fn((data) => ({ id: 'new-competition', ...data })),
      save: jest.fn((entity) => Promise.resolve(entity)),
    };
    listener.seasonRepo = {
      findOne: jest.fn().mockResolvedValue({ code: '2026' }),
    };
    return listener as IngestionEventListener & {
      competitionRepo: any;
      seasonRepo: any;
    };
  };

  it('does not infer scope from missing or partial references', () => {
    const listener: any = makeListener();
    expect(listener.competitionScope({})).toBeUndefined();
    expect(listener.competitionScope({ competitionFederationId: 'fed-1' })).toBeUndefined();
    expect(listener.competitionScope({ competitionCountryCode: 'CM' })).toBeUndefined();
    expect(
      listener.competitionScope({
        competitionFederationId: 'fed-1',
        competitionCountryCode: 'CMR',
      }),
    ).toBeUndefined();
  });

  it('normalizes a reviewed federation + ISO alpha-2 country', () => {
    const listener: any = makeListener();
    expect(
      listener.competitionScope({
        competitionFederationId: 'fed-1',
        competitionCountryCode: 'cm',
      }),
    ).toEqual({ federationId: 'fed-1', countryCode: 'CM' });
  });

  it('creates a competition with the explicitly reviewed scope', async () => {
    const listener: any = makeListener(null);
    const result = await listener.findOrCreateCompetition('MTN Elite One', 'season-1', {
      federationId: 'fed-cm',
      countryCode: 'CM',
    });

    expect(listener.competitionRepo.create).toHaveBeenCalledWith(
      expect.objectContaining({
        name: 'MTN Elite One',
        countryCode: 'CM',
        federationId: 'fed-cm',
      }),
    );
    expect(result.countryCode).toBe('CM');
  });

  it('fills only a missing federation when the country already matches', async () => {
    const existing = { id: 'c-1', countryCode: 'CM', federationId: null };
    const listener: any = makeListener(existing);
    await listener.findOrCreateCompetition('MTN Elite One', 'season-1', {
      federationId: 'fed-cm',
      countryCode: 'CM',
    });
    expect(listener.competitionRepo.save).toHaveBeenCalledWith(
      expect.objectContaining({ federationId: 'fed-cm' }),
    );
  });

  it('never overwrites an explicitly classified competition', async () => {
    const existing = { id: 'c-1', countryCode: 'CM', federationId: 'curated-fed' };
    const listener: any = makeListener(existing);
    const result = await listener.findOrCreateCompetition('MTN Elite One', 'season-1', {
      federationId: 'other-fed',
      countryCode: 'RW',
    });
    expect(listener.competitionRepo.save).not.toHaveBeenCalled();
    expect(result).toBe(existing);
  });
});
