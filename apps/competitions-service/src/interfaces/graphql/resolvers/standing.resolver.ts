import { Resolver, Query, Mutation, Args, ID, ResolveField, Parent } from '@nestjs/graphql';
import { QueryBus } from '@nestjs/cqrs';
import { UseGuards, OnModuleDestroy } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Queue } from 'bullmq';
import { JwtAuthGuard, RolesGuard, Roles, CurrentUser } from '@fas/shared';

import { GetStandingsQuery } from '@application/queries/standing/get-standings.query';
import { StandingType } from '@interfaces/graphql/types/standing.type';
import { StatsRecalcEnqueuedType } from '@interfaces/graphql/types/stats-recalc-enqueued.type';
import { TeamReference } from '@interfaces/graphql/types/references.type';
import { STATS_RECALC_QUEUE, StatsRecalcJobData } from '@application/workers/stats-recalc.worker';

@Resolver(() => StandingType)
export class StandingResolver implements OnModuleDestroy {
  private readonly queue: Queue<StatsRecalcJobData>;

  constructor(
    private readonly queryBus: QueryBus,
    private readonly config: ConfigService,
  ) {
    this.queue = new Queue<StatsRecalcJobData>(STATS_RECALC_QUEUE, {
      connection: {
        host: this.config.get('REDIS_HOST', 'localhost'),
        port: this.config.get<number>('REDIS_PORT', 6379),
      },
    });
  }

  async onModuleDestroy() {
    await this.queue.close();
  }

  @Query(() => [StandingType], {
    name: 'standings',
    description: 'Get standings for a stage ordered by points',
  })
  async getStandings(@Args('stageId', { type: () => ID }) stageId: string) {
    return this.queryBus.execute(new GetStandingsQuery(stageId));
  }

  /**
   * Recálculo bajo demanda de las estadísticas (tabla de posiciones) de toda
   * una competición (FP-55). Útil para corregir inconsistencias tras una
   * importación masiva por OCR/Excel. ASÍNCRONO: encola un job en BullMQ y
   * devuelve de inmediato; el worker recalcula todas las stages y notifica al
   * operador en tiempo real al terminar. Reintentos con backoff ante fallos.
   */
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('SUPER_ADMIN')
  @Mutation(() => StatsRecalcEnqueuedType, {
    name: 'competitionStatsRecalculate',
    description:
      'Enqueue an async recalculation of standings for all stages of a ' +
      'competition. Returns the queued job id. Requires SUPER_ADMIN.',
  })
  async recalculateCompetition(
    @Args('competitionId', { type: () => ID }) competitionId: string,
    @CurrentUser() user: { email?: string; id?: string },
  ): Promise<StatsRecalcEnqueuedType> {
    const job = await this.queue.add(
      'recalc',
      { competitionId, requestedBy: user?.email ?? user?.id },
      { attempts: 3, backoff: { type: 'exponential', delay: 3000 }, removeOnComplete: 100 },
    );
    return { jobId: String(job.id), status: 'QUEUED', competitionId };
  }

  /** Federated reference: the gateway resolves team fields via the teams subgraph. */
  @ResolveField(() => TeamReference, { description: 'Team entity (resolved by teams subgraph)' })
  team(@Parent() standing: StandingType): TeamReference {
    return { id: standing.teamId };
  }
}
