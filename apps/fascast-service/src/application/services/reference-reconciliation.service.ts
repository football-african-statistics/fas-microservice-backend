import {
  Inject,
  Injectable,
  Logger,
  OnApplicationBootstrap,
  OnApplicationShutdown,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Interval } from '@nestjs/schedule';
import { InjectRepository } from '@nestjs/typeorm';
import { IsNull, Not, Repository } from 'typeorm';
import { FascastEpisodeOrmEntity } from '@infrastructure/persistence/postgres/entities/fascast-episode.orm-entity';
import { FascastReferenceAuditOrmEntity } from '@infrastructure/persistence/postgres/entities/fascast-reference-audit.orm-entity';
import { FascastRelatedEntityType } from '@domain/enums';
import {
  EntityReferenceResolver,
  GraphQlEntityReferenceResolver,
} from './reference-reconciliation';

export const REFERENCE_RESOLVER = 'REFERENCE_RESOLVER';

/**
 * Periodically validates FASCAST cross-service references and persists an
 * audit row per check. Read-only with respect to episodes and third-party
 * services; it never deletes or repairs references automatically.
 */
@Injectable()
export class ReferenceReconciliationService
  implements OnApplicationBootstrap, OnApplicationShutdown
{
  private readonly logger = new Logger(ReferenceReconciliationService.name);
  private running = false;
  private startupTimer?: ReturnType<typeof setTimeout>;

  constructor(
    @InjectRepository(FascastEpisodeOrmEntity)
    private readonly episodeRepo: Repository<FascastEpisodeOrmEntity>,
    @InjectRepository(FascastReferenceAuditOrmEntity)
    private readonly auditRepo: Repository<FascastReferenceAuditOrmEntity>,
    @Inject(REFERENCE_RESOLVER)
    private readonly resolver: EntityReferenceResolver,
  ) {}

  /** First reconciliation shortly after startup, then every 6 hours. */
  onApplicationBootstrap(): void {
    this.startupTimer = setTimeout(() => void this.reconcile(), 15_000);
  }

  onApplicationShutdown(): void {
    if (this.startupTimer) clearTimeout(this.startupTimer);
  }

  /** Runs every 6 hours. */
  @Interval('fascast-reference-reconciliation', 6 * 60 * 60 * 1000)
  async reconcile(): Promise<void> {
    if (this.running) return;
    this.running = true;
    try {
      // Only rows with a complete reference can be checked. Filter in SQL instead
      // of loading every episode into memory.
      const candidates = await this.episodeRepo.find({
        where: {
          relatedEntityType: Not(IsNull()),
          relatedEntityId: Not(IsNull()),
        },
      });
      const seen = new Set<string>();
      const unique = candidates.filter((e) => {
        const key = `${e.id}:${e.relatedEntityType}:${e.relatedEntityId}`;
        if (seen.has(key)) return false;
        seen.add(key);
        return true;
      });
      for (const episode of unique) {
        const result = await this.resolver.resolve(
          episode.relatedEntityType!,
          episode.relatedEntityId!,
        );
        await this.auditRepo.save(
          this.auditRepo.create({
            episodeId: episode.id,
            relatedEntityType: episode.relatedEntityType,
            relatedEntityId: episode.relatedEntityId,
            status: result.status,
            details: result.details,
          }),
        );
        if (result.status !== 'VALID') {
          this.logger.warn(
            `Episode ${episode.id} reference ${episode.relatedEntityType}:${episode.relatedEntityId} -> ${result.status}${
              result.details ? ` (${result.details})` : ''
            }`,
          );
        }
      }
      this.logger.log(`Reconciled ${unique.length} FASCAST reference(s)`);
    } finally {
      this.running = false;
    }
  }
}

/** Builds endpoint map from service URLs; gateway is intentionally not used. */
export function serviceEndpointsFromConfig(
  config: ConfigService,
): Record<FascastRelatedEntityType, string> {
  const env = (key: string, fallback: string) => config.get<string>(key) ?? fallback;
  return {
    [FascastRelatedEntityType.COMPETITION]: env(
      'COMPETITIONS_SERVICE_URL',
      'http://localhost:3004/graphql',
    ),
    [FascastRelatedEntityType.MATCH]: env(
      'COMPETITIONS_SERVICE_URL',
      'http://localhost:3004/graphql',
    ),
    [FascastRelatedEntityType.TEAM]: env('TEAMS_SERVICE_URL', 'http://localhost:3002/graphql'),
    [FascastRelatedEntityType.PLAYER]: env('TEAMS_SERVICE_URL', 'http://localhost:3002/graphql'),
    [FascastRelatedEntityType.COUNTRY]: env(
      'GEOGRAPHY_SERVICE_URL',
      'http://localhost:3000/graphql',
    ),
  };
}

export const referenceResolverProvider = {
  provide: REFERENCE_RESOLVER,
  inject: [ConfigService],
  useFactory: (config: ConfigService) =>
    new GraphQlEntityReferenceResolver(serviceEndpointsFromConfig(config)),
};
