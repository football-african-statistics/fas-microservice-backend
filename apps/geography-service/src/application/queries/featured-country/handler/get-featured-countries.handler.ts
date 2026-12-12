import { IQueryHandler, QueryHandler } from '@nestjs/cqrs';
import { InjectRepository } from '@nestjs/typeorm';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import { Repository } from 'typeorm';
import { buildPaginationMeta } from '@fas/shared';
import { GetFeaturedCountriesQuery } from '../get-featured-countries.query';
import { FeaturedCountryOrmEntity } from '@infrastructure/persistence/postgres/entities/featured-country.orm-entity';
import { CountryStatsReadModel } from '@infrastructure/persistence/mongo/schemas/country-stats.schema';
import { topDivisionClubsFor } from '@application/jobs/country-stats-projection';

/**
 * Editorial configuration lives in Postgres; display data comes from the
 * CountryStats read model used by the map. Admin still gets the Postgres
 * `country` relation so CRUD never depends on a Mongo projection being fresh.
 */
@QueryHandler(GetFeaturedCountriesQuery)
export class GetFeaturedCountriesHandler implements IQueryHandler<GetFeaturedCountriesQuery> {
  constructor(
    @InjectRepository(FeaturedCountryOrmEntity)
    private readonly repo: Repository<FeaturedCountryOrmEntity>,
    @InjectModel('CountryStats')
    private readonly countryStatsModel: Model<CountryStatsReadModel>,
  ) {}

  async execute(query: GetFeaturedCountriesQuery) {
    const page = Math.max(1, Number(query.page) || 1);
    const limit = Math.min(100, Math.max(1, Number(query.limit) || 20));
    const [rows, total] = await this.repo.findAndCount({
      where: query.activeOnly ? { isActive: true } : undefined,
      order: { displayOrder: 'ASC', createdAt: 'ASC' },
      skip: (page - 1) * limit,
      take: limit,
      relations: ['country'],
    });

    const isoCodes = [
      ...new Set(
        rows
          .map((row) => row.country?.isoCode?.toUpperCase())
          .filter((iso): iso is string => Boolean(iso)),
      ),
    ];
    const stats = isoCodes.length
      ? await this.countryStatsModel
          .find({ isoCode: { $in: isoCodes } })
          .lean()
          .exec()
      : [];
    const countryIdByIso = new Map(
      rows
        .filter((row) => row.country?.isoCode && row.country?.id)
        .map((row) => [row.country!.isoCode.toUpperCase(), row.country!.id]),
    );
    const statsByIso = new Map<string, (typeof stats)[number]>();
    for (const stat of stats) {
      const iso = String(stat.isoCode).toUpperCase();
      const current = statsByIso.get(iso);
      // Prefer the canonical Postgres-id document; duplicates should only be
      // transient while the read model is being migrated.
      if (!current || stat._id === countryIdByIso.get(iso)) {
        statsByIso.set(iso, stat);
      }
    }

    const items = rows.map((row) => {
      const iso = row.country?.isoCode?.toUpperCase();
      const stat = iso ? statsByIso.get(iso) : undefined;
      const countryStats = stat
        ? {
            id: stat._id,
            name: stat.name,
            isoCode: stat.isoCode,
            flagUrl: stat.flagUrl,
            cafMember: stat.cafMember,
            continentCode: stat.continentCode,
            slug: stat.slug,
            totalClubs: stat.totalClubs,
            totalPlayers: stat.totalPlayers,
            totalDivisions: stat.totalDivisions,
            topDivisionClubs: stat.topDivisionClubs ?? null,
          }
        : row.country
          ? {
              // The editorial CRUD never depends on the Mongo projection being
              // populated; identity is always available from Postgres.
              id: row.country.id,
              name: row.country.name,
              isoCode: row.country.isoCode,
              flagUrl: row.country.flagUrl,
              cafMember: row.country.cafMember,
              continentCode: row.country.continent?.code ?? 'AF',
              slug: row.country.slug,
              totalClubs: 0,
              totalPlayers: 0,
              totalDivisions: 0,
              topDivisionClubs: topDivisionClubsFor(row.country.isoCode),
            }
          : null;
      return { ...row, countryStats };
    });

    return { items, meta: buildPaginationMeta(total, page, limit) };
  }
}
