import { Test, TestingModule } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { GetAgentByIdHandler } from './get-agent-by-id.handler';
import { GetAgentContactsHandler } from './get-agent-contacts.handler';
import { GetAgentByIdQuery } from '../get-agent-by-id.query';
import { GetAgentContactsQuery } from '../get-agent-contacts.query';
import { AgentOrmEntity } from '@infrastructure/persistence/postgres/entities/agent.orm-entity';

describe('Agent detail and contact handlers', () => {
  let byId: GetAgentByIdHandler;
  let contacts: GetAgentContactsHandler;
  const repo = { findOne: jest.fn(), find: jest.fn() };

  beforeEach(async () => {
    jest.clearAllMocks();
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        GetAgentByIdHandler,
        GetAgentContactsHandler,
        { provide: getRepositoryToken(AgentOrmEntity), useValue: repo },
      ],
    }).compile();
    byId = module.get(GetAgentByIdHandler);
    contacts = module.get(GetAgentContactsHandler);
  });

  it('returns null for a non-UUID id without querying the database', async () => {
    await expect(byId.execute(new GetAgentByIdQuery('unknown'))).resolves.toBeNull();
    expect(repo.findOne).not.toHaveBeenCalled();
  });

  it('returns the public agent fields for a valid id', async () => {
    const id = '0b1c2d3e-4f5a-4b6c-8d7e-9f0a1b2c3d4e';
    repo.findOne.mockResolvedValue({
      id,
      name: 'Hassan Ali',
      licenseNumber: 'FIFA-2025-EG-1234',
      licenseStatus: 'LICENSED',
      company: 'Ali Sports',
      nationality: 'EG',
      countryCode: 'EG',
      contactEmail: 'secret@example.com',
      createdAt: new Date('2026-01-01'),
      updatedAt: new Date('2026-01-02'),
    });
    const result = await byId.execute(new GetAgentByIdQuery(id));
    expect(result).toMatchObject({ id, name: 'Hassan Ali', licenseNumber: 'FIFA-2025-EG-1234' });
    expect(result).not.toHaveProperty('contactEmail');
  });

  it('returns contact details only for valid requested ids', async () => {
    const id = '0b1c2d3e-4f5a-4b6c-8d7e-9f0a1b2c3d4e';
    repo.find.mockResolvedValue([
      { id, contactEmail: 'agent@example.com', contactPhone: '+201234' },
    ]);
    const result = await contacts.execute(new GetAgentContactsQuery([id, 'invalid']));
    expect(repo.find).toHaveBeenCalledWith(
      expect.objectContaining({ where: { id: expect.anything() } }),
    );
    expect(result).toEqual([{ agentId: id, email: 'agent@example.com', phone: '+201234' }]);
  });

  it('returns an empty list when no valid ids are requested', async () => {
    await expect(contacts.execute(new GetAgentContactsQuery([]))).resolves.toEqual([]);
    await expect(contacts.execute(new GetAgentContactsQuery(['nope']))).resolves.toEqual([]);
    expect(repo.find).not.toHaveBeenCalled();
  });
});
