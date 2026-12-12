import { Test, TestingModule } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { getModelToken } from '@nestjs/mongoose';
import { GetFeaturedCountriesHandler } from './get-featured-countries.handler';
import { GetFeaturedCountryByIdHandler } from './get-featured-country-by-id.handler';
import { GetFeaturedCountriesQuery } from '../get-featured-countries.query';
import { GetFeaturedCountryByIdQuery } from '../get-featured-country-by-id.query';
import { FeaturedCountryOrmEntity } from '@infrastructure/persistence/postgres/entities/featured-country.orm-entity';

const statsChain = (rows: unknown[]) => ({
  lean: () => ({ exec: jest.fn().mockResolvedValue(rows) }),
});

describe('FeaturedCountry query handlers', () => {
  const repo = {
    findAndCount: jest.fn(),
    findOne: jest.fn(),
  };
  const statsModel = {
    find: jest.fn(),
  };

  beforeEach(async () => {
    jest.clearAllMocks();
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        GetFeaturedCountriesHandler,
        GetFeaturedCountryByIdHandler,
        { provide: getRepositoryToken(FeaturedCountryOrmEntity), useValue: repo },
        { provide: getModelToken('CountryStats'), useValue: statsModel },
      ],
    }).compile();
    module.get(GetFeaturedCountriesHandler);
    module.get(GetFeaturedCountryByIdHandler);
  });

  it('lists active featured countries ordered by display order', async () => {
    const handler = new GetFeaturedCountriesHandler(repo as any, statsModel as any);
    repo.findAndCount.mockResolvedValue([[{ id: 'fc-1', country: null }], 1]);

    const result = await handler.execute(new GetFeaturedCountriesQuery(1, 10, true));

    expect(repo.findAndCount).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { isActive: true },
        order: { displayOrder: 'ASC', createdAt: 'ASC' },
        relations: ['country'],
      }),
    );
    expect(result.items).toEqual([{ id: 'fc-1', country: null, countryStats: null }]);
    expect(result.meta).toMatchObject({ total: 1, page: 1, limit: 10 });
  });

  it('lists all entries without an active filter', async () => {
    const handler = new GetFeaturedCountriesHandler(repo as any, statsModel as any);
    repo.findAndCount.mockResolvedValue([[], 0]);

    await handler.execute(new GetFeaturedCountriesQuery());

    expect(repo.findAndCount).toHaveBeenCalledWith(expect.objectContaining({ where: undefined }));
  });

  it('enriches featured rows from the CountryStats read model', async () => {
    const handler = new GetFeaturedCountriesHandler(repo as any, statsModel as any);
    const row = {
      id: 'fc-1',
      country: {
        id: 'ng-id',
        name: 'Nigeria',
        isoCode: 'NG',
        flagUrl: 'https://flags/ng.webp',
        cafMember: true,
        slug: 'nigeria',
      },
    };
    repo.findAndCount.mockResolvedValue([[row], 1]);
    statsModel.find.mockReturnValue(
      statsChain([
        {
          _id: 'ng-id',
          name: 'Nigeria',
          isoCode: 'NG',
          flagUrl: 'https://flags/ng.webp',
          cafMember: true,
          continentCode: 'AF',
          slug: 'nigeria',
          totalClubs: 20,
          totalPlayers: 540,
          totalDivisions: 4,
        },
      ]),
    );

    const result = await handler.execute(new GetFeaturedCountriesQuery());

    expect(statsModel.find).toHaveBeenCalledWith({ isoCode: { $in: ['NG'] } });
    expect(result.items[0]).toMatchObject({
      id: 'fc-1',
      country: { id: 'ng-id' },
      countryStats: {
        id: 'ng-id',
        isoCode: 'NG',
        slug: 'nigeria',
        totalClubs: 20,
        totalPlayers: 540,
        totalDivisions: 4,
      },
    });
  });

  it('falls back to the Postgres country when the read model has no row', async () => {
    const handler = new GetFeaturedCountriesHandler(repo as any, statsModel as any);
    repo.findAndCount.mockResolvedValue([
      [
        {
          id: 'fc-1',
          country: {
            id: 'ng-id',
            name: 'Nigeria',
            isoCode: 'NG',
            flagUrl: 'https://flags/ng.webp',
            cafMember: true,
            slug: 'nigeria',
            continent: { code: 'AF' },
          },
        },
      ],
      1,
    ]);
    statsModel.find.mockReturnValue(statsChain([]));

    const result = await handler.execute(new GetFeaturedCountriesQuery());

    expect(result.items[0].countryStats).toMatchObject({
      id: 'ng-id',
      isoCode: 'NG',
      slug: 'nigeria',
      totalClubs: 0,
      totalPlayers: 0,
      totalDivisions: 0,
    });
  });

  it('finds one featured country with its country relation', async () => {
    const handler = new GetFeaturedCountryByIdHandler(repo as any);
    repo.findOne.mockResolvedValue({ id: 'fc-1' });

    await expect(handler.execute(new GetFeaturedCountryByIdQuery('fc-1'))).resolves.toEqual({
      id: 'fc-1',
    });
    expect(repo.findOne).toHaveBeenCalledWith({
      where: { id: 'fc-1' },
      relations: ['country'],
    });
  });
});
