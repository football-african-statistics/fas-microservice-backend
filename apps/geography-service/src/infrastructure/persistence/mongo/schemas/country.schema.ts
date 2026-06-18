import { Schema } from 'mongoose';

export interface CountryReadModel {
  _id: string;
  name: string;
  isoCode: string;
  cafMember: boolean;
  continentId?: string;
}

export const CountrySchema = new Schema<CountryReadModel>({
  _id: { type: String, required: true },
  name: { type: String, required: true },
  isoCode: { type: String, required: true },
  cafMember: { type: Boolean, default: false },
  continentId: { type: String },
});
