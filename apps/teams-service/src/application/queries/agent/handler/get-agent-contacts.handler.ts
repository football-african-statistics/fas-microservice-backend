import { IQueryHandler, QueryHandler } from '@nestjs/cqrs';
import { InjectRepository } from '@nestjs/typeorm';
import { In, Repository } from 'typeorm';
import { GetAgentContactsQuery } from '../get-agent-contacts.query';
import { AgentOrmEntity } from '@infrastructure/persistence/postgres/entities/agent.orm-entity';

export interface AgentContact {
  agentId: string;
  email: string | null;
  phone: string | null;
}

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

@QueryHandler(GetAgentContactsQuery)
export class GetAgentContactsHandler implements IQueryHandler<GetAgentContactsQuery> {
  constructor(
    @InjectRepository(AgentOrmEntity)
    private readonly repo: Repository<AgentOrmEntity>,
  ) {}

  async execute(query: GetAgentContactsQuery): Promise<AgentContact[]> {
    const ids = [...new Set((query.ids ?? []).filter((id) => UUID_RE.test(String(id))))];
    if (!ids.length) return [];
    const rows = await this.repo.find({
      where: { id: In(ids) },
      select: ['id', 'contactEmail', 'contactPhone'],
    });
    return rows.map((row) => ({
      agentId: row.id,
      email: row.contactEmail ?? null,
      phone: row.contactPhone ?? null,
    }));
  }
}
