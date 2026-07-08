import { Injectable, Logger } from '@nestjs/common';
import { Cron, CronExpression } from '@nestjs/schedule';
import { InjectRepository } from '@nestjs/typeorm';
import { InjectModel } from '@nestjs/mongoose';
import { Repository } from 'typeorm';
import { Model } from 'mongoose';
import { CountryOrmEntity } from '@infrastructure/persistence/postgres/entities/country.orm-entity';
import { CountryStatsReadModel } from '@infrastructure/persistence/mongo/schemas/country-stats.schema';
import { RedisService } from '@infrastructure/persistence/redis/redis.service';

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
      const countries = await this.countryRepo.find({
        relations: ['continent'],
      });

      const stats: CountryStatsReadModel[] = countries.map((country) => ({
        _id: country.id,
        name: country.name,
        isoCode: country.isoCode,
        flagUrl: country.flagUrl,
        cafMember: country.cafMember,
        continentCode: country.continent?.code || 'AF',
        slug: country.slug,
        totalClubs: 100,
        totalPlayers: 200,
        totalDivisions: 5,
        updatedAt: new Date(),
      }));

      const bulkOps = stats.map((stat) => ({
        updateOne: {
          filter: { _id: stat._id },
          update: { $set: stat },
          upsert: true,
        },
      }));

      await this.countryStatsModel.bulkWrite(bulkOps);

      await this.redisService.invalidatePattern(`${this.CACHE_KEY}*`);

      this.logger.log(`Synced ${stats.length} country stats to MongoDB, cache invalidated.`);
    } catch (error) {
      this.logger.error('Continent map sync failed', error);
    }
  }
}
