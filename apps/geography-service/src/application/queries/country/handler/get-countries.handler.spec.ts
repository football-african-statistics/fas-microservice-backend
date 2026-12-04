import { Test, TestingModule } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { GetCountriesHandler } from './get-countries.handler';
import { GetCountriesQuery } from '../get-countries.query';
import { CountryOrmEntity } from '@infrastructure/persistence/postgres/entities/country.orm-entity';

describe('GetCountriesHandler', () => {
  let handler: GetCountriesHandler;
  let repo: any;

  beforeEach(async () => {
    repo = {
      findAndCount: jest.fn(),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        GetCountriesHandler,
        { provide: getRepositoryToken(CountryOrmEntity), useValue: repo },
      ],
    }).compile();

    handler = module.get(GetCountriesHandler);
  });

  it('should return paginated countries', async () => {
    const countries = [{ id: '1', name: 'Cameroon' }, { id: '2', name: 'Nigeria' }];
    repo.findAndCount.mockResolvedValue([countries, 54]);

    const query = Object.assign(new GetCountriesQuery(), { page: 1, limit: 10 });
    const result = await handler.execute(query);

    expect(result.items).toEqual(countries);
    expect(result.meta.total).toBe(54);
  });

  it('should apply correct skip/take for pagination', async () => {
    repo.findAndCount.mockResolvedValue([[], 0]);

    const query = Object.assign(new GetCountriesQuery(), { page: 3, limit: 5 });
    await handler.execute(query);

    expect(repo.findAndCount).toHaveBeenCalledWith(
      expect.objectContaining({ skip: 10, take: 5 }),
    );
  });

  it('should filter by name using slug when name is provided', async () => {
    repo.findAndCount.mockResolvedValue([[], 0]);

    const query = Object.assign(new GetCountriesQuery(), { page: 1, limit: 10, name: 'Cameroon' });
    await handler.execute(query);

    expect(repo.findAndCount).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({ slug: expect.anything() }),
      }),
    );
  });
});
