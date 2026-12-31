import { IQueryHandler, QueryHandler } from '@nestjs/cqrs';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, Brackets } from 'typeorm';
import { buildPaginationMeta } from '@fas/shared';
import { GetAgentsQuery } from '../get-agents.query';
import {
  AGENT_LICENSE_STATUSES,
  AgentOrmEntity,
} from '@infrastructure/persistence/postgres/entities/agent.orm-entity';
import { AgentsCacheService } from '@infrastructure/cache/agents-cache.service';

export interface PublicAgent {
  id: string;
  name: string;
  licenseNumber: string;
  licenseStatus: string;
  company: string | null;
  nationality: string;
  countryCode: string;
  createdAt: Date;
  updatedAt: Date;
}

/** Public projection: never exposes contact fields. */
export const toPublicAgent = (row: AgentOrmEntity): PublicAgent => ({
  id: row.id,
  name: row.name,
  licenseNumber: row.licenseNumber,
  licenseStatus: row.licenseStatus,
  company: row.company ?? null,
  nationality: row.nationality,
  countryCode: row.countryCode,
  createdAt: row.createdAt,
  updatedAt: row.updatedAt,
});

export interface AgentsPage {
  items: PublicAgent[];
  meta: ReturnType<typeof buildPaginationMeta>;
}

@QueryHandler(GetAgentsQuery)
export class GetAgentsHandler implements IQueryHandler<GetAgentsQuery> {
  constructor(
    @InjectRepository(AgentOrmEntity)
    private readonly repo: Repository<AgentOrmEntity>,
    private readonly cache: AgentsCacheService,
  ) {}

  async execute(query: GetAgentsQuery): Promise<AgentsPage> {
    const page = Math.max(1, Number(query.page) || 1);
    const limit = Math.min(200, Math.max(1, Number(query.limit) || 25));
    const name = query.name?.trim() || undefined;
    const countryCode = query.countryCode?.trim().toUpperCase() || undefined;
    const nationality = query.nationality?.trim().toUpperCase() || undefined;
    const licenseStatus = query.licenseStatus?.trim().toUpperCase() || undefined;

    if (licenseStatus && !AGENT_LICENSE_STATUSES.includes(licenseStatus as never)) {
      throw new Error(`Invalid agent licence status filter: ${query.licenseStatus}`);
    }

    const cacheKey = this.cache.listKey({
      page,
      limit,
      name,
      countryCode,
      licenseStatus,
      nationality,
    });
    const cached = await this.cache.get<AgentsPage>(cacheKey);
    if (cached) return cached;

    const qb = this.repo
      .createQueryBuilder('agent')
      .orderBy('agent.name', 'ASC')
      .skip((page - 1) * limit)
      .take(limit);

    if (countryCode) {
      qb.andWhere('agent.country_code = :countryCode', { countryCode });
    }
    if (nationality) {
      qb.andWhere('agent.nationality = :nationality', { nationality });
    }
    if (licenseStatus) {
      qb.andWhere('agent.license_status = :licenseStatus', { licenseStatus });
    }
    if (name) {
      qb.andWhere(
        new Brackets((where) => {
          where
            .where('agent.name ILIKE :name', { name: `%${name}%` })
            .orWhere('agent.company ILIKE :name', { name: `%${name}%` })
            .orWhere('agent.license_number ILIKE :name', { name: `%${name}%` });
        }),
      );
    }

    const [rows, total] = await qb.getManyAndCount();
    const result: AgentsPage = {
      items: rows.map(toPublicAgent),
      meta: buildPaginationMeta(total, page, limit),
    };
    await this.cache.set(cacheKey, result);
    return result;
  }
}
