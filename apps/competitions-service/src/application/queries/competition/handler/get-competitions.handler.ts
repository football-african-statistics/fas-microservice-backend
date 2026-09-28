import { IQueryHandler, QueryHandler } from '@nestjs/cqrs';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, ILike, IsNull, Not } from 'typeorm';
import { buildPaginationMeta } from '@fas/shared';
import { GetCompetitionsQuery } from '../get-competitions.query';
import { CompetitionOrmEntity } from '@infrastructure/persistence/postgres/entities/competition.orm-entity';

@QueryHandler(GetCompetitionsQuery)
export class GetCompetitionsHandler implements IQueryHandler<GetCompetitionsQuery> {
  constructor(
    @InjectRepository(CompetitionOrmEntity)
    private readonly repo: Repository<CompetitionOrmEntity>,
  ) {}

  async execute(query: GetCompetitionsQuery) {
    const { page, limit, name, seasonId, divisionLevel, international, countryCode } = query;

    const where: Record<string, unknown> = {};
    if (name) where.name = ILike(`%${name}%`);
    if (seasonId) where.seasonId = seasonId;
    if (divisionLevel != null) where.divisionLevel = divisionLevel;

    // Scope filters. A competition is "international" when it has no country
    // (e.g. CAF Champions League); "national" when it belongs to a country.
    // An explicit countryCode filter wins over the international flag.
    if (countryCode) {
      where.countryCode = countryCode;
    } else if (international != null) {
      where.countryCode = international ? IsNull() : Not(IsNull());
    }

    const [items, total] = await this.repo.findAndCount({
      where: Object.keys(where).length ? where : undefined,
      skip: (page - 1) * limit,
      take: limit,
      order: { divisionLevel: 'ASC', name: 'ASC' },
    });
    return { items, meta: buildPaginationMeta(total, page, limit) };
  }
}
