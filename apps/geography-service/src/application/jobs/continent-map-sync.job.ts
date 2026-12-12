import { Injectable, Logger } from '@nestjs/common';
import { Cron, CronExpression } from '@nestjs/schedule';
import { InjectRepository } from '@nestjs/typeorm';
import { InjectModel } from '@nestjs/mongoose';
import { Repository } from 'typeorm';
import { Model } from 'mongoose';
import { CountryOrmEntity } from '@infrastructure/persistence/postgres/entities/country.orm-entity';
import { CountryStatsReadModel } from '@infrastructure/persistence/mongo/schemas/country-stats.schema';
import { RedisService } from '@infrastructure/persistence/redis/redis.service';
import { duplicateStatsIds, isoKey, topDivisionClubsFor } from './country-stats-projection';

@Injectable()
export class ContinentMapSyncJob {
  private readonly logger = new Logger(ContinentMapSyncJob.name);
  private readonly CACHE_KEY = 'continent-map';

  constructor(
    @InjectRepository(CountryOrmEntity)
    private readonly countryRepo: Repository<CountryOrmEntity>,
    @InjectModel('CountryStats')
    private readonly countryStatsModel: Model<CountryStatsReadModel>,
    private readonly redisService: RedisService,
  ) {}

  @Cron(CronExpression.EVERY_12_HOURS)
  async syncContinentMap(): Promise<void> {
    this.logger.log('Starting continent map sync...');

    try {
      const countries = await this.countryRepo.find({ relations: ['continent'] });
      const canonicalByIso = new Map(
        countries.map((country) => [isoKey(country.isoCode), country]),
      );
      const canonicalIds = new Set(countries.map((country) => country.id));

      const existing = await this.countryStatsModel.find({}).lean().exec();
      const ops: Parameters<Model<CountryStatsReadModel>['bulkWrite']>[0] = [];

      for (const [iso, country] of canonicalByIso) {
        ops.push({
          updateOne: {
            filter: { _id: country.id },
            update: {
              // Identity is owned by this job. Metrics are owned by
              // CountryStatsRecalcJob; never overwrite them here or the two
              // 12h crons would race and publish stale/null values.
              $set: {
                name: country.name,
                isoCode: country.isoCode,
                flagUrl: country.flagUrl,
                cafMember: country.cafMember,
                continentCode: country.continent?.code || 'AF',
                slug: country.slug,
                topDivisionClubs: topDivisionClubsFor(iso),
                updatedAt: new Date(),
              },
              $setOnInsert: {
                totalClubs: null,
                totalPlayers: null,
                totalDivisions: null,
              },
            },
            upsert: true,
          },
        });
      }

      if (ops.length) await this.countryStatsModel.bulkWrite(ops);

      const duplicateIds = duplicateStatsIds(
        existing,
        new Map([...canonicalByIso].map(([iso, country]) => [iso, country.id])),
      ).filter((id) => !canonicalIds.has(id));
      if (duplicateIds.length) {
        await this.countryStatsModel.deleteMany({ _id: { $in: duplicateIds } });
        this.logger.log(`Removed ${duplicateIds.length} duplicate CountryStats rows`);
      }

      await this.redisService.invalidatePattern(`${this.CACHE_KEY}*`);
      this.logger.log(`Synced ${ops.length} country stats to MongoDB, cache invalidated.`);
    } catch (error) {
      this.logger.error('Continent map sync failed', error);
    }
  }
}
