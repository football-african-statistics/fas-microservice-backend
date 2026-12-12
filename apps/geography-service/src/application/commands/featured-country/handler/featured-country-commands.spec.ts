import { Test, TestingModule } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { NotFoundException } from '@nestjs/common';
import { CreateFeaturedCountryHandler } from './create-featured-country.handler';
import { UpdateFeaturedCountryHandler } from './update-featured-country.handler';
import { DeleteFeaturedCountryHandler } from './delete-featured-country.handler';
import { CreateFeaturedCountryCommand } from '../create-featured-country.command';
import { UpdateFeaturedCountryCommand } from '../update-featured-country.command';
import { DeleteFeaturedCountryCommand } from '../delete-featured-country.command';
import { FeaturedCountryOrmEntity } from '@infrastructure/persistence/postgres/entities/featured-country.orm-entity';

describe('FeaturedCountry command handlers', () => {
  let createHandler: CreateFeaturedCountryHandler;
  let updateHandler: UpdateFeaturedCountryHandler;
  let deleteHandler: DeleteFeaturedCountryHandler;
  const repo = {
    create: jest.fn((v) => v),
    save: jest.fn(async (v) => ({ ...v, id: 'fc-1' })),
    findOne: jest.fn(),
    remove: jest.fn(async (v) => v),
  };

  beforeEach(async () => {
    jest.clearAllMocks();
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        CreateFeaturedCountryHandler,
        UpdateFeaturedCountryHandler,
        DeleteFeaturedCountryHandler,
        { provide: getRepositoryToken(FeaturedCountryOrmEntity), useValue: repo },
      ],
    }).compile();
    createHandler = module.get(CreateFeaturedCountryHandler);
    updateHandler = module.get(UpdateFeaturedCountryHandler);
    deleteHandler = module.get(DeleteFeaturedCountryHandler);
  });

  it('creates a featured country', async () => {
    repo.findOne.mockReset();
    repo.findOne.mockResolvedValue({ id: 'fc-1' });
    const result = await createHandler.execute(
      new CreateFeaturedCountryCommand({
        countryId: '11111111-1111-4111-8111-111111111111',
        featuredReason: 'Football powerhouse',
        displayOrder: 1,
        isActive: true,
      }),
    );

    expect(repo.create).toHaveBeenCalledWith({
      countryId: '11111111-1111-4111-8111-111111111111',
      featuredReason: 'Football powerhouse',
      displayOrder: 1,
      isActive: true,
    });
    expect(repo.findOne).toHaveBeenCalledWith({
      where: { id: 'fc-1' },
      relations: ['country'],
    });
    expect(result).toMatchObject({ id: 'fc-1' });
  });

  it('updates an existing featured country', async () => {
    repo.findOne.mockReset();
    repo.findOne
      .mockResolvedValueOnce({ id: 'fc-1', displayOrder: 1, isActive: true })
      .mockResolvedValueOnce({ id: 'fc-1', displayOrder: 2, isActive: false });

    const result = await updateHandler.execute(
      new UpdateFeaturedCountryCommand({ id: 'fc-1', displayOrder: 2, isActive: false }),
    );

    expect(repo.save).toHaveBeenCalledWith(
      expect.objectContaining({ id: 'fc-1', displayOrder: 2, isActive: false }),
    );
    expect(result).toMatchObject({ id: 'fc-1' });
  });

  it('throws when updating a missing featured country', async () => {
    repo.findOne.mockResolvedValue(null);

    await expect(
      updateHandler.execute(new UpdateFeaturedCountryCommand({ id: 'missing' })),
    ).rejects.toBeInstanceOf(NotFoundException);
  });

  it('deletes an existing featured country', async () => {
    repo.findOne.mockResolvedValue({ id: 'fc-1' });

    await expect(deleteHandler.execute(new DeleteFeaturedCountryCommand('fc-1'))).resolves.toBe(
      true,
    );
    expect(repo.remove).toHaveBeenCalledWith({ id: 'fc-1' });
  });

  it('throws when deleting a missing featured country', async () => {
    repo.findOne.mockResolvedValue(null);

    await expect(
      deleteHandler.execute(new DeleteFeaturedCountryCommand('missing')),
    ).rejects.toBeInstanceOf(NotFoundException);
  });
});
