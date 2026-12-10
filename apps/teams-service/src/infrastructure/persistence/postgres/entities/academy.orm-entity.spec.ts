import { AcademyOrmEntity } from './academy.orm-entity';

describe('AcademyOrmEntity', () => {
  it('generates a country-scoped slug without touching teams', () => {
    const academy = new AcademyOrmEntity();
    academy.name = 'Future Stars Academy';
    academy.countryCode = 'GH';

    academy.generateSlug();

    expect(academy.slug).toBe('future-stars-academy-gh');
    expect((academy as any).seniorTeamId).toBeUndefined();
  });

  it('allows homonymous academies in different countries', () => {
    const gh = new AcademyOrmEntity();
    gh.name = 'JMG Academy';
    gh.countryCode = 'GH';
    gh.generateSlug();

    const ml = new AcademyOrmEntity();
    ml.name = 'JMG Academy';
    ml.countryCode = 'ML';
    ml.generateSlug();

    expect(gh.slug).not.toBe(ml.slug);
  });
});
