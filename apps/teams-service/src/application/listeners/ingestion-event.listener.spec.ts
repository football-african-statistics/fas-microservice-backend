import { IngestionEventListener } from './ingestion-event.listener';
import { CreateAcademyCommand } from '@application/commands/academy/create-academy.command';
import { UpdateAcademyCommand } from '@application/commands/academy/update-academy.command';
import { EVENTS } from '@fas/shared';

const makeRepo = () => ({
  findOne: jest.fn(),
  update: jest.fn().mockResolvedValue(undefined),
  save: jest.fn(),
});

describe('IngestionEventListener ACADEMY', () => {
  let listener: IngestionEventListener;
  let eventBus: { subscribe: jest.Mock; publish: jest.Mock };
  let commandBus: { execute: jest.Mock };
  let academyRepo: ReturnType<typeof makeRepo>;

  const event = (data: Record<string, any>, references: Record<string, string> = {}) => ({
    type: EVENTS.INGESTION_APPROVED,
    payload: {
      documentId: 'doc-1',
      documentType: 'ACADEMY',
      extractedData: data,
      resolvedReferences: references,
    },
    timestamp: new Date().toISOString(),
    source: 'data-ingestion-service',
  });

  beforeEach(() => {
    eventBus = { subscribe: jest.fn(), publish: jest.fn().mockResolvedValue(undefined) };
    commandBus = { execute: jest.fn() };
    academyRepo = makeRepo();
    listener = new IngestionEventListener(
      eventBus as any,
      commandBus as any,
      {} as any,
      makeRepo() as any,
      makeRepo() as any,
      makeRepo() as any,
      makeRepo() as any,
      makeRepo() as any,
      makeRepo() as any,
      makeRepo() as any,
      academyRepo as any,
    );
  });

  it('creates an academy without creating a team from its name', async () => {
    commandBus.execute.mockImplementation(async (command) => {
      if (command instanceof CreateAcademyCommand) return { id: 'academy-1' };
      return { id: 'unexpected' };
    });

    await (listener as any).handle(
      event(
        {
          name: 'Future Stars Academy',
          countryCode: 'gh',
          gender: 'mixed',
          ageGroups: [17, 13, 17],
          seniorTeam: null,
        },
        { federationId: '11111111-1111-4111-8111-111111111111' },
      ),
    );

    expect(commandBus.execute).toHaveBeenCalledTimes(1);
    const command = commandBus.execute.mock.calls[0][0];
    expect(command).toBeInstanceOf(CreateAcademyCommand);
    expect(command.input).toMatchObject({
      name: 'Future Stars Academy',
      countryCode: 'GH',
      gender: 'MIXED',
      ageGroups: [13, 17],
      federationId: '11111111-1111-4111-8111-111111111111',
    });
    expect(command.input.seniorTeamId).toBeUndefined();
    expect(eventBus.publish).toHaveBeenCalledWith(
      EVENTS.INGESTION_ENTITY_CREATED,
      { documentId: 'doc-1', entityType: 'ACADEMY', entityId: 'academy-1' },
      'teams-service',
    );
  });

  it('derives country from the federation when OCR only has countryName', async () => {
    commandBus.execute.mockResolvedValue({ id: 'academy-1' });

    await (listener as any).handle(
      event(
        { name: 'Future Stars Academy', countryName: 'Ghana' },
        { federationCountryCode: 'GH' },
      ),
    );

    const command = commandBus.execute.mock.calls[0][0];
    expect(command).toBeInstanceOf(CreateAcademyCommand);
    expect(command.input.countryCode).toBe('GH');
  });

  it('reuses an existing academy by name and country without creating a new one', async () => {
    // First lookup is by sourceDocumentId (none), then by name + country.
    academyRepo.findOne
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce({ id: 'academy-existing' });
    commandBus.execute.mockResolvedValue({ id: 'academy-existing' });

    await (listener as any).handle(event({ name: 'ASEC Mimosas', countryCode: 'CI' }));

    expect(commandBus.execute).toHaveBeenCalledTimes(1);
    const command = commandBus.execute.mock.calls[0][0];
    expect(command).toBeInstanceOf(UpdateAcademyCommand);
    expect(command.input.id).toBe('academy-existing');
    expect(academyRepo.update).toHaveBeenCalledWith(
      { id: 'academy-existing' },
      { sourceDocumentId: 'doc-1' },
    );
  });

  it('updates the academy already linked to the same document', async () => {
    academyRepo.findOne.mockImplementation(async ({ where }) =>
      where?.sourceDocumentId ? { id: 'academy-by-doc' } : null,
    );
    commandBus.execute.mockResolvedValue({ id: 'academy-by-doc' });

    await (listener as any).handle(event({ name: 'Future Stars Academy', countryCode: 'GH' }));

    const command = commandBus.execute.mock.calls[0][0];
    expect(command).toBeInstanceOf(UpdateAcademyCommand);
    expect(command.input.id).toBe('academy-by-doc');
  });

  it('links the senior team only through the explicit reference', async () => {
    commandBus.execute.mockResolvedValue({ id: 'academy-1' });
    const seniorTeamId = '22222222-2222-4222-8222-222222222222';

    await (listener as any).handle(
      event(
        { name: 'KCCA Soccer Academy', countryCode: 'UG', seniorTeam: 'KCCA FC' },
        { seniorTeamId },
      ),
    );

    const command = commandBus.execute.mock.calls[0][0];
    expect(command).toBeInstanceOf(CreateAcademyCommand);
    expect(command.input.seniorTeamId).toBe(seniorTeamId);
  });
});
