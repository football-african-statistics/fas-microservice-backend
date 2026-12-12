import { Schema } from 'mongoose';

export interface CountryStatsReadModel {
  _id: string;
  name: string;
  isoCode: string;
  flagUrl: string;
  cafMember: boolean;
  continentCode: string;
  slug: string;
  totalClubs: number;
  totalPlayers: number;
  totalDivisions: number;
  topDivisionClubs: number | null;
  updatedAt: Date;
}

export const CountryStatsSchema = new Schema<CountryStatsReadModel>(
  {
    _id: { type: String, required: true },
    name: { type: String, required: true },
    isoCode: { type: String, required: true },
    flagUrl: { type: String, required: true },
    cafMember: { type: Boolean, default: false },
    continentCode: { type: String, required: true },
    slug: { type: String, required: true },
    totalClubs: { type: Number, default: 0 },
    totalPlayers: { type: Number, default: 0 },
    totalDivisions: { type: Number, default: 0 },
    topDivisionClubs: { type: Number, default: null },
    updatedAt: { type: Date, default: Date.now },
  },
  { timestamps: false },
);
