/**
 * Canonical top-division club counts for the CountryStats read model.
 *
 * Metric: unique clubs in the men's top-division league (tier 1, non-women,
 * non-cup). This is NOT the total number of team rows in a country.
 *
 * Source: COUNTRY_LEAGUES (Wikipedia URLs included per country).
 * Generated from the curated dataset on 2026-12-11.
 */
export interface TopDivisionClubEntry {
  clubs: number;
  league: string;
  season: string | null;
  source: string | null;
}

export const TOP_DIVISION_CLUBS: Record<string, TopDivisionClubEntry> = {
  DZ: {
    clubs: 16,
    league: 'Ligue Professionnelle 1',
    season: '2026–27',
    source: 'https://en.wikipedia.org/wiki/Algerian_Ligue_Professionnelle_1',
  },
  AO: {
    clubs: 16,
    league: 'Girabola',
    season: '2025–26',
    source: 'https://en.wikipedia.org/wiki/2025%E2%80%9326_Girabola',
  },
  BJ: {
    clubs: 36,
    league: 'Championnat National du Bénin',
    season: '2021–22',
    source: 'https://en.wikipedia.org/wiki/Benin_Premier_League',
  },
  BW: {
    clubs: 16,
    league: 'Botswana Premier League',
    season: '2025–26',
    source: 'https://en.wikipedia.org/wiki/Botswana_Premier_League',
  },
  BF: {
    clubs: 15,
    league: 'Fasofoot Ligue 1',
    season: '2021–22',
    source: 'https://en.wikipedia.org/wiki/Burkinab%C3%A9_Premier_League',
  },
  BI: {
    clubs: 16,
    league: 'Burundi Ligue A',
    season: '2022–23',
    source: 'https://en.wikipedia.org/wiki/Burundi_Ligue_A',
  },
  CV: {
    clubs: 12,
    league: 'Campeonato Nacional de Cabo Verde',
    season: '2016–17',
    source: 'https://en.wikipedia.org/wiki/Cape_Verdean_Football_Championship',
  },
  CM: {
    clubs: 14,
    league: 'Elite One',
    season: '2025–26',
    source: 'https://en.wikipedia.org/wiki/Elite_One',
  },
  CF: {
    clubs: 12,
    league: 'Ligue de Bangui (Super Ligue)',
    season: '2023–24',
    source: 'https://en.wikipedia.org/wiki/Central_African_Republic_League',
  },
  TD: {
    clubs: 12,
    league: 'Ligue Nationale de Football (LINAFOOT)',
    season: '2025–26',
    source: 'https://en.wikipedia.org/wiki/Chad_Premier_League',
  },
  KM: {
    clubs: 30,
    league: 'Comoros Premier League',
    season: '2021–22',
    source: 'https://en.wikipedia.org/wiki/Comoros_Premier_League',
  },
  CG: {
    clubs: 20,
    league: 'Ligue 1 (Championnat National)',
    season: '2016',
    source: 'https://en.wikipedia.org/wiki/Congo_Premier_League',
  },
  CD: {
    clubs: 31,
    league: 'Linafoot Ligue 1',
    season: '2025–26',
    source: 'https://en.wikipedia.org/wiki/Linafoot',
  },
  CI: {
    clubs: 16,
    league: 'Ligue 1',
    season: '2024–25',
    source: 'https://en.wikipedia.org/wiki/Ligue_1_(Ivory_Coast)',
  },
  DJ: {
    clubs: 10,
    league: 'Djibouti Premier League',
    season: '2022–23',
    source: 'https://en.wikipedia.org/wiki/Djibouti_Premier_League',
  },
  EG: {
    clubs: 20,
    league: 'Egyptian Premier League',
    season: '2026–27',
    source: 'https://en.wikipedia.org/wiki/Egyptian_Premier_League',
  },
  GQ: {
    clubs: 24,
    league: 'Liga Nacional de Fútbol (LIFGE)',
    season: '2026–27',
    source: 'https://en.wikipedia.org/wiki/Equatoguinean_Primera_Divisi%C3%B3n',
  },
  ER: {
    clubs: 7,
    league: 'Eritrean Premier League',
    season: null,
    source: 'https://en.wikipedia.org/wiki/Eritrean_Premier_League',
  },
  SZ: {
    clubs: 14,
    league: 'Premier League of Eswatini',
    season: '2024–25',
    source: 'https://en.wikipedia.org/wiki/Eswatini_Premier_League',
  },
  ET: {
    clubs: 16,
    league: 'Ethiopian Premier League',
    season: '2022–23',
    source: 'https://en.wikipedia.org/wiki/Ethiopian_Premier_League',
  },
  GA: {
    clubs: 14,
    league: 'Championnat National D1',
    season: '2025–26',
    source: 'https://en.wikipedia.org/wiki/Gabon_Championnat_National_D1',
  },
  GM: {
    clubs: 16,
    league: 'GFF League First Division',
    season: '2021–22',
    source: 'https://en.wikipedia.org/wiki/Gambia_Football_Federation_League',
  },
  GH: {
    clubs: 18,
    league: 'Ghana Premier League',
    season: '2026–27',
    source: 'https://en.wikipedia.org/wiki/Ghana_Premier_League',
  },
  GN: {
    clubs: 14,
    league: 'Ligue 1 Pro',
    season: '2021–22',
    source: 'https://en.wikipedia.org/wiki/Guin%C3%A9e_Championnat_National',
  },
  GW: {
    clubs: 17,
    league: 'Campeonato Nacional da Guiné-Bissau',
    season: '2020',
    source: 'https://en.wikipedia.org/wiki/Campeonato_Nacional_da_Guin%C3%A9-Bissau',
  },
  KE: {
    clubs: 18,
    league: 'Kenyan Premier League',
    season: '2024–25',
    source: 'https://en.wikipedia.org/wiki/Kenyan_Premier_League',
  },
  LS: {
    clubs: 16,
    league: 'Lesotho Premier League',
    season: '2024–25',
    source: 'https://en.wikipedia.org/wiki/Lesotho_Premier_League',
  },
  LR: {
    clubs: 14,
    league: 'LFA First Division',
    season: '2024–25',
    source: 'https://en.wikipedia.org/wiki/Liberian_First_Division',
  },
  LY: {
    clubs: 21,
    league: 'Libyan Premier League',
    season: '2023–24',
    source: 'https://en.wikipedia.org/wiki/Libyan_Premier_League',
  },
  MG: {
    clubs: 17,
    league: 'Championnat National Division 1 (PFL)',
    season: '2022–23',
    source: 'https://en.wikipedia.org/wiki/Malagasy_Pro_League',
  },
  MW: {
    clubs: 16,
    league: 'Super League of Malawi',
    season: '2023',
    source: 'https://en.wikipedia.org/wiki/Malawi_Super_League',
  },
  ML: {
    clubs: 18,
    league: 'Ligue 1 Mali',
    season: '2021–22',
    source: 'https://en.wikipedia.org/wiki/Ligue_1_Mali',
  },
  MR: {
    clubs: 16,
    league: 'Super D1',
    season: '2025–26',
    source: 'https://en.wikipedia.org/wiki/Mauritanian_Premier_League',
  },
  MU: {
    clubs: 10,
    league: 'Mauritian Premier League',
    season: '2025–26',
    source: 'https://en.wikipedia.org/wiki/Mauritian_Premier_League',
  },
  MA: {
    clubs: 16,
    league: 'Botola Pro',
    season: '2025–26',
    source: 'https://en.wikipedia.org/wiki/Botola',
  },
  MZ: {
    clubs: 12,
    league: 'Moçambola',
    season: '2022',
    source: 'https://en.wikipedia.org/wiki/Mo%C3%A7ambola',
  },
  NA: {
    clubs: 16,
    league: 'Namibia Premiership',
    season: '2024–25',
    source: 'https://en.wikipedia.org/wiki/Namibia_Premier_League',
  },
  NE: {
    clubs: 14,
    league: 'Super Ligue',
    season: '2021–22',
    source: 'https://en.wikipedia.org/wiki/Niger_Super_Ligue',
  },
  NG: {
    clubs: 20,
    league: 'Nigeria Premier Football League (NPFL)',
    season: '2025–26',
    source: 'https://en.wikipedia.org/wiki/2025%E2%80%9326_Nigeria_Premier_Football_League',
  },
  RW: {
    clubs: 16,
    league: 'Rwanda Premier League',
    season: '2025–26',
    source: 'https://en.wikipedia.org/wiki/Rwanda_Premier_League',
  },
  ST: {
    clubs: 18,
    league: 'Campeonato Nacional',
    season: '2021–22',
    source:
      'https://en.wikipedia.org/wiki/S%C3%A3o_Tom%C3%A9_and_Pr%C3%ADncipe_Football_Championship',
  },
  SN: {
    clubs: 16,
    league: 'Ligue 1',
    season: '2025–26',
    source: 'https://en.wikipedia.org/wiki/Senegal_Ligue_1',
  },
  SC: {
    clubs: 10,
    league: 'Seychelles Premier League',
    season: '2023–24',
    source: 'https://en.wikipedia.org/wiki/Seychelles_Premier_League',
  },
  SL: {
    clubs: 18,
    league: 'Sierra Leone National Premier League',
    season: '2024–25',
    source: 'https://en.wikipedia.org/wiki/Sierra_Leone_National_Premier_League',
  },
  SO: {
    clubs: 12,
    league: 'Somali National League',
    season: '2024–25',
    source: 'https://en.wikipedia.org/wiki/Somali_National_League',
  },
  ZA: {
    clubs: 16,
    league: 'Betway Premiership',
    season: '2026–27',
    source: 'https://en.wikipedia.org/wiki/South_African_Premiership',
  },
  SS: {
    clubs: 14,
    league: 'South Sudan Premier League',
    season: '2024–25',
    source: 'https://en.wikipedia.org/wiki/South_Sudan_Premier_League',
  },
  SD: {
    clubs: 33,
    league: 'Sudan Premier League',
    season: '2026–27',
    source: 'https://en.wikipedia.org/wiki/Sudan_Premier_League',
  },
  TZ: {
    clubs: 15,
    league: 'Ligi Kuu Tanzania Bara',
    season: '2023–24',
    source: 'https://en.wikipedia.org/wiki/Ligi_Kuu_Tanzania_Bara',
  },
  TG: {
    clubs: 16,
    league: 'Championnat National de Première Division',
    season: '2021–22',
    source: 'https://en.wikipedia.org/wiki/Togolese_Championnat_National',
  },
  TN: {
    clubs: 16,
    league: 'Ligue Professionnelle 1',
    season: '2026–27',
    source: 'https://en.wikipedia.org/wiki/Tunisian_Ligue_Professionnelle_1',
  },
  UG: {
    clubs: 16,
    league: 'Uganda Premier League',
    season: '2025–26',
    source: 'https://en.wikipedia.org/wiki/Uganda_Premier_League',
  },
  ZM: {
    clubs: 18,
    league: 'Zambia Super League',
    season: '2025–26',
    source: 'https://en.wikipedia.org/wiki/Zambia_Super_League',
  },
  ZW: {
    clubs: 18,
    league: 'Premier Soccer League',
    season: '2025',
    source: 'https://en.wikipedia.org/wiki/Zimbabwe_Premier_Soccer_League',
  },
};
