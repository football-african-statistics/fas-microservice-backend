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

      // Los contadores los deriva el pipeline de ingesta (populate_geography.py)
      // y se guardan en Mongo. Este job solo sincroniza la identidad del pais;
      // NO debe sobrescribir totalClubs/Players/Divisions con valores falsos.
      const stats: CountryStatsReadModel[] = countries.map((country) => ({
        _id: country.id,
        name: country.name,
        isoCode: country.isoCode,
        flagUrl: country.flagUrl,
        cafMember: country.cafMember,
        continentCode: country.continent?.code || 'AF',
        slug: country.slug,
        totalClubs: 0,
        totalPlayers: 0,
        totalDivisions: 0,
        updatedAt: new Date(),
      }));

      const bulkOps = stats.map((stat) => ({
        updateOne: {
          filter: { _id: stat._id },
          update: {
            $set: {
              name: stat.name,
              isoCode: stat.isoCode,
              flagUrl: stat.flagUrl,
              cafMember: stat.cafMember,
              continentCode: stat.continentCode,
              slug: stat.slug,
              updatedAt: stat.updatedAt,
            },
            $setOnInsert: {
              totalClubs: stat.totalClubs,
              totalPlayers: stat.totalPlayers,
              totalDivisions: stat.totalDivisions,
            },
          },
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
