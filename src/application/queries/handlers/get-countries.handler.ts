import { IQueryHandler, QueryHandler } from '@nestjs/cqrs';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import { GetCountriesQuery } from '../get-countries.query';
import { CountryReadModel } from '../../../infrastructure/persistence/mongo/schemas/country.schema';

@QueryHandler(GetCountriesQuery)
export class GetCountriesHandler implements IQueryHandler<GetCountriesQuery> {
  constructor(@InjectModel('Country') private readonly countryModel: Model<CountryReadModel>) {}

  async execute(): Promise<CountryReadModel[]> {
    return this.countryModel.find().lean().exec();
  }
}
