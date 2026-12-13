import { Injectable, OnModuleInit } from '@nestjs/common';
import { DataSource } from 'typeorm';
import {
  argString,
  EditorialScopeRegistry,
  EditorialScopeResolver,
  ResolvedResourceScope,
} from '@fas/shared';
import { FascastEpisodeOrmEntity } from '../persistence/postgres/entities/fascast-episode.orm-entity';
import { FascastPodcastOrmEntity } from '../persistence/postgres/entities/fascast-podcast.orm-entity';

const OPERATIONS = new Set([
  'fascastPodcastCreate',
  'fascastPodcastUpdate',
  'fascastPodcastDelete',
  'fascastEpisodeCreate',
  'fascastEpisodeUpdate',
  'fascastEpisodeDelete',
  'fascastRequestUpload',
]);

/**
 * FASCAST is editorial content without a country/league column. Scoped editors
 * cannot create or modify it; only global admins/operators can.
 */
@Injectable()
export class FascastScopeResolver implements EditorialScopeResolver, OnModuleInit {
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
    if (
      resource === 'fascastPodcastCreate' ||
      resource === 'fascastEpisodeCreate' ||
      resource === 'fascastRequestUpload'
    ) {
      return { global: true, entityType: 'fascast' };
    }
    const id = argString(args, 'id');
    if (!id) return null;
    if (resource.startsWith('fascastPodcast')) {
      const podcast = await this.dataSource
        .getRepository(FascastPodcastOrmEntity)
        .findOne({ where: { id } });
      return podcast ? { global: true, entityType: 'fascast_podcast', entityId: podcast.id } : null;
    }
    const episode = await this.dataSource
      .getRepository(FascastEpisodeOrmEntity)
      .findOne({ where: { id } });
    return episode ? { global: true, entityType: 'fascast_episode', entityId: episode.id } : null;
  }
}
