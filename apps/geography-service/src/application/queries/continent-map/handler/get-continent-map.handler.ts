import { IQueryHandler, QueryHandler } from '@nestjs/cqrs';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import { GetContinentMapQuery } from '../get-continent-map.query';
import { CountryStatsReadModel } from '../../../../infrastructure/persistence/mongo/schemas/country-stats.schema';
import { RedisService } from '../../../../infrastructure/persistence/redis/redis.service';

const CACHE_KEY = 'continent-map';
const CACHE_TTL = 43200; // 12 hours in seconds

@QueryHandler(GetContinentMapQuery)
export class GetContinentMapHandler implements IQueryHandler<GetContinentMapQuery> {
  constructor(
    @InjectModel('CountryStats')
    private readonly countryStatsModel: Model<CountryStatsReadModel>,
    private readonly redisService: RedisService,
  ) {}

  async execute(query: GetContinentMapQuery): Promise<CountryStatsReadModel[]> {
    const cacheKey = query.continentCode ? `${CACHE_KEY}:${query.continentCode}` : CACHE_KEY;

    // Try Redis cache first
    const cached = await this.redisService.get<CountryStatsReadModel[]>(cacheKey);
    if (cached) {
      return cached;
    }

    // Fallback to MongoDB
    const filter = query.continentCode ? { continentCode: query.continentCode.toUpperCase() } : {};

    const stats = await this.countryStatsModel.find(filter).sort({ name: 1 }).lean().exec();

    // Cache in Redis
    if (stats.length > 0) {
      await this.redisService.set(cacheKey, stats, CACHE_TTL);
    }

    return stats;
  }
}
