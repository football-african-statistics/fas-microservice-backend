import { TeamsScopeResolver } from './teams-scope.resolver';
import { TeamOrmEntity } from '../persistence/postgres/entities/team.orm-entity';
import { CoachOrmEntity } from '../persistence/postgres/entities/coach.orm-entity';
import { CoachHistoryOrmEntity } from '../persistence/postgres/entities/coach-history.orm-entity';
import { CoachAttributeScoreOrmEntity } from '../persistence/postgres/entities/coach-attribute-score.orm-entity';
import { FeaturedTeamOrmEntity } from '../persistence/postgres/entities/featured-team.orm-entity';

describe('TeamsScopeResolver', () => {
  const teamCm = { id: 'team-cm', countryCode: 'CM', federationId: 'fed-1' };
  const teamNg = { id: 'team-ng', countryCode: 'NG', federationId: 'fed-2' };
  const coach = { id: 'coach-1', currentTeamId: 'team-cm' };
  const history = { id: 'history-1', countryCode: 'CM', coachId: 'coach-1' };
  const score = { id: 'score-1', coachId: 'coach-1' };
  const featured = { id: 'featured-1', teamId: 'team-cm' };

  const dataSource = {
    getRepository: jest.fn((entity: any) => ({
      findOne: jest.fn(async ({ where: { id } }: any) => {
        const rows: Record<string, any> = {
          [TeamOrmEntity.name]: { 'team-cm': teamCm, 'team-ng': teamNg },
          [CoachOrmEntity.name]: { 'coach-1': coach },
          [CoachHistoryOrmEntity.name]: { 'history-1': history },
          [CoachAttributeScoreOrmEntity.name]: { 'score-1': score },
          [FeaturedTeamOrmEntity.name]: { 'featured-1': featured },
        };
        return rows[entity.name]?.[id] ?? null;
      }),
    })),
  };
  const resolver = new TeamsScopeResolver(dataSource as any, { register: jest.fn() } as any);

  it('does not trust a client-supplied country when creating a team', async () => {
    await expect(
      resolver.resolve('teamCreate', { input: { federationId: 'fed-1', countryCode: 'CM' } }),
    ).resolves.toBeNull();
  });

  it('derives coach history scope from the coach current team', async () => {
    await expect(
      resolver.resolve('coachHistoryCreate', { input: { coachId: 'coach-1', countryCode: 'NG' } }),
    ).resolves.toMatchObject({ countryCode: 'CM' });
  });

  it('requires the destination scope when moving a coach score', async () => {
    const scope = await resolver.resolve('coachAttributeScoreUpdate', {
      input: { id: 'score-1', coachId: 'coach-1' },
    });
    expect(scope).toMatchObject({ countryCode: 'CM' });
  });

  it('requires the destination scope when moving a featured team', async () => {
    const scope = await resolver.resolve('featuredTeamUpdate', {
      input: { id: 'featured-1', teamId: 'team-ng' },
    });
    expect(scope).toMatchObject({ countryCode: 'CM' });
    expect(scope?.additional).toEqual([expect.objectContaining({ countryCode: 'NG' })]);
  });

  it('denies academy creation without a server-verifiable senior team', async () => {
    await expect(
      resolver.resolve('academyCreate', { input: { countryCode: 'CM', name: 'Academy' } }),
    ).resolves.toBeNull();
  });
});
