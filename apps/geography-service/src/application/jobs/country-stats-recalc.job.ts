import { Injectable, Logger } from '@nestjs/common';
import { Cron, CronExpression } from '@nestjs/schedule';
import { InjectDataSource } from '@nestjs/typeorm';
import { InjectModel } from '@nestjs/mongoose';
import { DataSource } from 'typeorm';
import { Model } from 'mongoose';
import { CountryStatsReadModel } from '@infrastructure/persistence/mongo/schemas/country-stats.schema';
import { RedisService } from '@infrastructure/persistence/redis/redis.service';

interface CountRow {
  country_code: string;
  total: string;
}

/**
 * Recalcula los contadores de continentMap desde las filas reales de fas_teams
 * y los publica en MongoDB + Redis. La query GraphQL NO consulta estas BDs:
 * solo lee el modelo de lectura.
 */
@Injectable()
export class CountryStatsRecalcJob {
  private readonly logger = new Logger(CountryStatsRecalcJob.name);
  private readonly CACHE_PATTERN = 'continent-map*';

  constructor(
    @InjectDataSource('teams') private readonly teamsDataSource: DataSource,
    @InjectModel('CountryStats') private readonly statsModel: Model<CountryStatsReadModel>,
    private readonly redisService: RedisService,
  ) {}

  @Cron(CronExpression.EVERY_12_HOURS)
  async recalculate(): Promise<void> {
    try {
      const players = (await this.teamsDataSource.query(
        `select country_code, count(*)::text as total from player
         where country_code is not null group by country_code`,
      )) as CountRow[];
      const clubs = (await this.teamsDataSource.query(
        `select country_code, count(*)::text as total from teams
         where country_code is not null group by country_code`,
      )) as CountRow[];

      const pmap = new Map(players.map((r) => [r.country_code, Number(r.total)]));
      const cmap = new Map(clubs.map((r) => [r.country_code, Number(r.total)]));

      // Los divisions se derivan de las competiciones y no cambian con este cron.
      const docs = await this.statsModel.find({}).lean().exec();
      await Promise.all(
        docs.map((doc) =>
          this.statsModel
            .updateOne(
              { _id: doc._id },
              {
                $set: {
                  totalPlayers: pmap.get(doc.isoCode) ?? 0,
                  totalClubs: cmap.get(doc.isoCode) ?? 0,
                  updatedAt: new Date(),
                },
              },
            )
            .exec(),
        ),
      );

      await this.redisService.invalidatePattern(this.CACHE_PATTERN);
      this.logger.log(
        `Country stats recalculated: ${docs.length} countries, ` +
          `${players.reduce((n, r) => n + Number(r.total), 0)} players, ` +
          `${clubs.reduce((n, r) => n + Number(r.total), 0)} clubs`,
      );
    } catch (error: any) {
      this.logger.error(`Country stats recalc failed: ${error.message}`);
    }
  }
}
