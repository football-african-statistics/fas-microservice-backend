import { IQueryHandler, QueryHandler } from '@nestjs/cqrs';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { GetAgentByIdQuery } from '../get-agent-by-id.query';
import { AgentOrmEntity } from '@infrastructure/persistence/postgres/entities/agent.orm-entity';
import { toPublicAgent, PublicAgent } from './get-agents.handler';

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

@QueryHandler(GetAgentByIdQuery)
export class GetAgentByIdHandler implements IQueryHandler<GetAgentByIdQuery> {
  constructor(
    @InjectRepository(AgentOrmEntity)
    private readonly repo: Repository<AgentOrmEntity>,
  ) {}

  async execute(query: GetAgentByIdQuery): Promise<PublicAgent | null> {
    if (!UUID_RE.test(query.id)) return null;
    const row = await this.repo.findOne({ where: { id: query.id } });
    return row ? toPublicAgent(row) : null;
  }
}
