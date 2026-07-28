import { Test, TestingModule } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { CreateAssociationHandler } from './create-association.handler';
import { CreateAssociationCommand } from '../create-association.command';
import { AssociationOrmEntity } from '@infrastructure/persistence/postgres/entities/association.orm.entity';
import { EventPublisher } from '@infrastructure/messaging/event-publisher';

describe('CreateAssociationHandler', () => {
  let handler: CreateAssociationHandler;
  let repo: any;
  let events: any;

  beforeEach(async () => {
    repo = {
      create: jest.fn((data) => ({ id: 'assoc-1', ...data })),
      save: jest.fn((entity) => Promise.resolve(entity)),
    };
    events = {
      publish: jest.fn().mockResolvedValue(undefined),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        CreateAssociationHandler,
        { provide: getRepositoryToken(AssociationOrmEntity), useValue: repo },
        { provide: EventPublisher, useValue: events },
      ],
    }).compile();

    handler = module.get(CreateAssociationHandler);
  });

  it('should create an association and publish event', async () => {
    const input = { name: 'FECAFOOT', federationId: 'fed-1', countryId: 'cm-1' };
    const result = await handler.execute(new CreateAssociationCommand(input as any));

    expect(repo.create).toHaveBeenCalledWith(input);
    expect(repo.save).toHaveBeenCalled();
    expect(events.publish).toHaveBeenCalledWith('association.created', expect.objectContaining({ id: 'assoc-1' }));
    expect(result.id).toBe('assoc-1');
  });
});
