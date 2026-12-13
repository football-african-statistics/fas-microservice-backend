import { CompetitionsScopeResolver } from './competitions-scope.resolver';
import { CompetitionOrmEntity } from '../persistence/postgres/entities/competition.orm-entity';
import { StageOrmEntity } from '../persistence/postgres/entities/stage.orm-entity';
import { FixtureOrmEntity } from '../persistence/postgres/entities/fixture.orm-entity';
import { MatchOrmEntity } from '../persistence/postgres/entities/match.orm-entity';
import { MatchEventOrmEntity } from '../persistence/postgres/entities/match-event.orm-entity';
import { MatchLineupOrmEntity } from '../persistence/postgres/entities/match-lineup.orm-entity';

describe('CompetitionsScopeResolver', () => {
  const competition = { id: 'comp-1', countryCode: 'CM' };
  const otherCompetition = { id: 'comp-2', countryCode: 'NG' };
  const stage = { id: 'stage-1', competitionId: 'comp-1' };
  const otherStage = { id: 'stage-2', competitionId: 'comp-2' };
  const fixture = { id: 'fixture-1', stageId: 'stage-1' };
  const otherFixture = { id: 'fixture-2', stageId: 'stage-2' };
  const match = { id: 'match-1', fixtureId: 'fixture-1' };
  const otherMatch = { id: 'match-2', fixtureId: 'fixture-2' };
  const event = { id: 'event-1', matchId: 'match-1' };
  const lineup = { id: 'lineup-1', matchId: 'match-1' };

  const dataSource = {
    getRepository: jest.fn((entity: any) => ({
      findOne: jest.fn(async ({ where: { id } }: any) => {
        const rows: Record<string, any> = {
          [CompetitionOrmEntity.name]: { 'comp-1': competition, 'comp-2': otherCompetition },
          [StageOrmEntity.name]: { 'stage-1': stage, 'stage-2': otherStage },
          [FixtureOrmEntity.name]: { 'fixture-1': fixture, 'fixture-2': otherFixture },
          [MatchOrmEntity.name]: { 'match-1': match, 'match-2': otherMatch },
          [MatchEventOrmEntity.name]: { 'event-1': event },
          [MatchLineupOrmEntity.name]: { 'lineup-1': lineup },
        };
        return rows[entity.name]?.[id] ?? null;
      }),
    })),
  };
  const registry = { register: jest.fn() };
  const resolver = new CompetitionsScopeResolver(dataSource as any, registry as any);

  it('does not trust a client country when creating a competition', async () => {
    await expect(
      resolver.resolve('competitionCreate', { input: { countryCode: 'CM' } }),
    ).resolves.toBeNull();
  });

  it('resolves a new stage from its persisted competition', async () => {
    await expect(
      resolver.resolve('stageCreate', { input: { competitionId: 'comp-1' } }),
    ).resolves.toMatchObject({ competitionId: 'comp-1', countryCode: 'CM' });
  });

  it('requires both source and target scope when moving a match event', async () => {
    const scope = await resolver.resolve('matchEventUpdate', {
      input: { id: 'event-1', matchId: 'match-2' },
    });
    expect(scope).toMatchObject({ competitionId: 'comp-1' });
    expect(scope?.additional).toEqual([
      expect.objectContaining({ competitionId: 'comp-2', countryCode: 'NG' }),
    ]);
  });

  it('requires both source and target scope when moving a match lineup', async () => {
    const scope = await resolver.resolve('matchLineupUpdate', {
      input: { id: 'lineup-1', matchId: 'match-2' },
    });
    expect(scope).toMatchObject({ competitionId: 'comp-1' });
    expect(scope?.additional).toEqual([expect.objectContaining({ competitionId: 'comp-2' })]);
  });

  it('requires both source and target scope when moving a stage', async () => {
    const scope = await resolver.resolve('stageUpdate', {
      input: { id: 'stage-1', competitionId: 'comp-2' },
    });
    expect(scope).toMatchObject({ competitionId: 'comp-1' });
    expect(scope?.additional).toEqual([expect.objectContaining({ competitionId: 'comp-2' })]);
  });

  it('returns null for an unknown resource', async () => {
    await expect(resolver.resolve('unknown', {})).resolves.toBeNull();
  });
});
