import { IQueryHandler, QueryHandler } from '@nestjs/cqrs';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import { buildPaginationMeta } from '@fas/shared';
import { GetCountriesQuery } from '../get-countries.query';
import { CountryReadModel } from '../../../infrastructure/persistence/mongo/schemas/country.schema';

@QueryHandler(GetCountriesQuery)
export class GetCountriesHandler implements IQueryHandler<GetCountriesQuery> {
  constructor(@InjectModel('Country') private readonly countryModel: Model<CountryReadModel>) {}

  async execute(query: GetCountriesQuery) {
    const page = Math.max(1, query.page);
    const limit = Math.max(1, Math.min(100, query.limit));
    const skip = (page - 1) * limit;

    const [items, total] = await Promise.all([
      this.countryModel.find().skip(skip).limit(limit).lean().exec(),
      this.countryModel.countDocuments().exec(),
    ]);

    return { items, meta: buildPaginationMeta(total, page, limit) };
  }
}
