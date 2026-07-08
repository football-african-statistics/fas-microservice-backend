import { IQueryHandler, QueryHandler } from '@nestjs/cqrs';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import { GetCountryByIdQuery } from '../get-country-by-id.query';
import { CountryReadModel } from '../../../../infrastructure/persistence/mongo/schemas/country.schema';

@QueryHandler(GetCountryByIdQuery)
export class GetCountryByIdHandler implements IQueryHandler<GetCountryByIdQuery> {
  constructor(@InjectModel('Country') private readonly countryModel: Model<CountryReadModel>) {}

  async execute(query: GetCountryByIdQuery): Promise<CountryReadModel | null> {
    return this.countryModel.findOne({ _id: query.id }).lean().exec();
  }
}
