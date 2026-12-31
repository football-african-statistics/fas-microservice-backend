import { Resolver, Query, Args, ID, ObjectType } from '@nestjs/graphql';
import { QueryBus } from '@nestjs/cqrs';
import { UseGuards } from '@nestjs/common';
import { JwtAuthGuard, PermissionsGuard, RequirePermissions, Paginated } from '@fas/shared';

import { AgentsArgs } from '@interfaces/graphql/args/agents.args';
import { GetAgentsQuery } from '@application/queries/agent/get-agents.query';
import { GetAgentByIdQuery } from '@application/queries/agent/get-agent-by-id.query';
import { GetAgentContactsQuery } from '@application/queries/agent/get-agent-contacts.query';
import { AgentType, AgentContactType } from '@interfaces/graphql/types/agent.type';

@ObjectType()
class AgentsResponse extends Paginated(AgentType) {}

@Resolver(() => AgentType)
export class AgentResolver {
  constructor(private readonly queryBus: QueryBus) {}

  @Query(() => AgentsResponse, {
    name: 'agents',
    description:
      'List licensed FIFA agents, filterable by country and licence status. Contact details are never included here.',
  })
  async getAgents(@Args() args: AgentsArgs) {
    return this.queryBus.execute(Object.assign(new GetAgentsQuery(), args));
  }

  @Query(() => AgentType, {
    name: 'agent',
    nullable: true,
    description: 'Get a single FIFA agent by ID (public fields only).',
  })
  async getAgent(@Args('id', { type: () => ID }) id: string) {
    return this.queryBus.execute(new GetAgentByIdQuery(id));
  }

  @UseGuards(JwtAuthGuard, PermissionsGuard)
  @RequirePermissions('agents:contact')
  @Query(() => [AgentContactType], {
    name: 'agentContacts',
    description:
      'Contact details for agents. Requires authentication and the agents:contact permission (enabled plans).',
  })
  async getAgentContacts(@Args('ids', { type: () => [ID] }) ids: string[]) {
    return this.queryBus.execute(new GetAgentContactsQuery(ids));
  }
}
