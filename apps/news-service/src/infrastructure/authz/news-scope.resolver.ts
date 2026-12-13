import { Injectable, OnModuleInit } from '@nestjs/common';
import { DataSource } from 'typeorm';
import {
  argString,
  EditorialScopeRegistry,
  EditorialScopeResolver,
  ResolvedResourceScope,
} from '@fas/shared';
import { NewsOrmEntity } from '../persistence/postgres/entities/news.orm-entity';

const OPERATIONS = new Set(['newsCreate', 'newsUpdate', 'newsDelete']);

/**
 * News only stores a loose cross-service reference, not an authoritative
 * country/league scope. Scoped editors are therefore denied until a curated
 * scope column or a cross-service resolver is introduced.
 */
@Injectable()
export class NewsScopeResolver implements EditorialScopeResolver, OnModuleInit {
  constructor(
    private readonly dataSource: DataSource,
    private readonly registry: EditorialScopeRegistry,
  ) {}

  onModuleInit() {
    this.registry.register(this);
  }

  supports(resource: string): boolean {
    return OPERATIONS.has(resource);
  }

  async resolve(
    resource: string,
    args: Record<string, unknown>,
  ): Promise<ResolvedResourceScope | null> {
    const id = argString(args, 'id');
    if (resource === 'newsCreate') return { global: true, entityType: 'news' };
    if (!id) return null;
    const news = await this.dataSource.getRepository(NewsOrmEntity).findOne({ where: { id } });
    if (!news) return null;
    return { global: true, entityType: 'news', entityId: news.id };
  }
}
