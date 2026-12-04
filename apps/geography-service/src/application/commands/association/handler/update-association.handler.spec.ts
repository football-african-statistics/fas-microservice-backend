import { Test, TestingModule } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { NotFoundException } from '@nestjs/common';
import { UpdateAssociationHandler } from './update-association.handler';
import { UpdateAssociationCommand } from '../update-association.command';
import { AssociationOrmEntity } from '@infrastructure/persistence/postgres/entities/association.orm.entity';
import { EventPublisher } from '@infrastructure/messaging/event-publisher';

describe('UpdateAssociationHandler', () => {
  let handler: UpdateAssociationHandler;
  let repo: any;
  let events: any;

  beforeEach(async () => {
    repo = {
      preload: jest.fn(),
      save: jest.fn((entity) => Promise.resolve(entity)),
    };
    events = {
      publish: jest.fn().mockResolvedValue(undefined),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        UpdateAssociationHandler,
        { provide: getRepositoryToken(AssociationOrmEntity), useValue: repo },
        { provide: EventPublisher, useValue: events },
      ],
    }).compile();

    handler = module.get(UpdateAssociationHandler);
  });

  it('should update association using preload and publish event', async () => {
    const updated = { id: 'assoc-1', name: 'Updated FECAFOOT' };
    repo.preload.mockResolvedValue(updated);

    const input = { id: 'assoc-1', name: 'Updated FECAFOOT' };
    const result = await handler.execute(new UpdateAssociationCommand(input as any));

    expect(repo.preload).toHaveBeenCalledWith(input);
    expect(repo.save).toHaveBeenCalledWith(updated);
    expect(events.publish).toHaveBeenCalledWith('association.updated', input);
    expect(result.name).toBe('Updated FECAFOOT');
  });

  it('should throw NotFoundException if association not found', async () => {
    repo.preload.mockResolvedValue(null);

    const input = { id: 'non-existent', name: 'X' };
    await expect(
      handler.execute(new UpdateAssociationCommand(input as any)),
    ).rejects.toThrow(NotFoundException);
  });
});
