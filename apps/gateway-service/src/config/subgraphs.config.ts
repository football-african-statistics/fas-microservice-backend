export const subgraphs = [
  {
    name: 'auth',
    url: process.env.AUTH_SERVICE_URL ?? 'http://localhost:3001/graphql',
    required: false,
  },
  {
    name: 'geography',
    url: process.env.GEOGRAPHY_SERVICE_URL ?? 'http://localhost:3000/graphql',
    required: false,
  },
  {
    name: 'teams',
    url: process.env.TEAMS_SERVICE_URL ?? 'http://localhost:3002/graphql',
    required: false,
  },
  {
    name: 'membership',
    url: process.env.MEMBERSHIP_SERVICE_URL ?? 'http://localhost:3003/graphql',
    required: false,
  },
  {
    name: 'competitions',
    url: process.env.COMPETITIONS_SERVICE_URL ?? 'http://localhost:3004/graphql',
    required: false,
  },
  {
    name: 'data-ingestion',
    url: process.env.DATA_INGESTION_SERVICE_URL ?? 'http://localhost:3005/graphql',
    required: false,
  },
  {
    name: 'news',
    url: process.env.NEWS_SERVICE_URL ?? 'http://localhost:3007/graphql',
    required: false,
  },
  {
    name: 'fascast',
    url: process.env.FASCAST_SERVICE_URL ?? 'http://localhost:3008/graphql',
    required: false,
  },
];
