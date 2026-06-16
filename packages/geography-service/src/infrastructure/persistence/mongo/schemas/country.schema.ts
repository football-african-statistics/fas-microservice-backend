import { Schema } from 'mongoose';

export interface CountryReadModel {
  _id: string;
  name: string;
  isoCode: string;
  flagEmoji?: string;
  cafMember: boolean;
}

export const CountrySchema = new Schema<CountryReadModel>({
  _id: { type: String, required: true },
  name: { type: String, required: true },
  isoCode: { type: String, required: true },
  flagEmoji: { type: String },
  cafMember: { type: Boolean, default: false },
});
