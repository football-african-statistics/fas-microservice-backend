import { Injectable, Logger, OnApplicationBootstrap } from '@nestjs/common';
import { Cron, CronExpression } from '@nestjs/schedule';
import { InjectDataSource } from '@nestjs/typeorm';
import { InjectModel } from '@nestjs/mongoose';
import { DataSource } from 'typeorm';
import { Model } from 'mongoose';
import { CountryStatsReadModel } from '@infrastructure/persistence/mongo/schemas/country-stats.schema';
import { RedisService } from '@infrastructure/persistence/redis/redis.service';
import { topDivisionClubsFor } from './country-stats-projection';
import { ContinentMapSyncJob } from './continent-map-sync.job';

/**
 * Refreshes the CountryStats projection.
 *
 * Only `topDivisionClubs` is published as a verified metric today. The raw
 * `teams`/`player` counts are kept as diagnostics: they are not a census of
 * clubs or national players and must not be presented as such in the UI.
 *
 * totalDivisions is deliberately left untouched: competitions-service does
 * not expose a curated division pyramid yet, and writing 0 would be a lie.
 */
@Injectable()
export class CountryStatsRecalcJob implements OnApplicationBootstrap {
  private readonly logger = new Logger(CountryStatsRecalcJob.name);
  private readonly CACHE_PATTERN = 'continent-map*';

  constructor(
    @InjectDataSource('teams') private readonly teamsDataSource: DataSource,
    @InjectModel('CountryStats') private readonly statsModel: Model<CountryStatsReadModel>,
    private readonly redisService: RedisService,
    private readonly continentMapSync: ContinentMapSyncJob,
  ) {}

  /** Publish a fresh projection on startup; do not wait up to 12h after deploy. */
  async onApplicationBootstrap(): Promise<void> {
    await this.continentMapSync.syncContinentMap();
    await this.recalculate();
  }

  @Cron(CronExpression.EVERY_12_HOURS)
  async recalculate(): Promise<void> {
    try {
      const players = (await this.teamsDataSource.query(
        `select upper(trim(country_code)) as country_code, count(*)::text as total
         from player
         where country_code is not null
         group by upper(trim(country_code))`,
      )) as { country_code: string; total: string }[];
      // Audited cleanup: count only teams not excluded by the classification
      // table. Rows are never deleted or reassigned; they are excluded from
      // the count with evidence and reason.
      const teams = (await this.teamsDataSource.query(
        `select upper(trim(t.country_code)) as country_code, count(*)::text as total
         from teams t
         where t.country_code is not null
           and not exists (
             select 1 from team_count_classification c
             where c.team_id = t.team_id and c.decision = 'EXCLUDE'
           )
         group by upper(trim(t.country_code))`,
      )) as { country_code: string; total: string }[];

      const pmap = new Map(players.map((r) => [r.country_code, Number(r.total)]));
      const tmap = new Map(teams.map((r) => [r.country_code, Number(r.total)]));

      const docs = await this.statsModel.find({}).lean().exec();
      await Promise.all(
        docs.map((doc) => {
          const iso = String(doc.isoCode ?? '')
            .trim()
            .toUpperCase();
          return this.statsModel
            .updateOne(
              { _id: doc._id },
              {
                $set: {
                  // Technical coverage counts, not verified public metrics.
                  totalPlayers: pmap.get(iso) ?? 0,
                  totalClubs: tmap.get(iso) ?? 0,
                  topDivisionClubs: topDivisionClubsFor(iso),
                  updatedAt: new Date(),
                },
              },
            )
            .exec();
        }),
      );

      await this.redisService.invalidatePattern(this.CACHE_PATTERN);
      this.logger.log(`Country stats refreshed: ${docs.length} countries`);
    } catch (error: any) {
      this.logger.error(`Country stats recalc failed: ${error.message}`);
    }
  }
}
