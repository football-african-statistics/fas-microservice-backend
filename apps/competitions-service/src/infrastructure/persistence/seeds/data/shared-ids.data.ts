/**
 * Fixed UUIDs shared across services so cross-service references line up.
 * Mirrors apps/teams-service/.../seeds/data/shared-ids.data.ts — keep in sync.
 */
export const SEED_IDS = {
  federationId: '00000000-0000-4000-8000-0000000000f1',
  seasonId: '00000000-0000-4000-8000-000000000501',
  competitionId: '00000000-0000-4000-8000-000000000502',
  stageId: '00000000-0000-4000-8000-000000000503',
  // International competition the web looks up by code prefix (AFCON-/CAF-CL-/…).
  intlCompetitionId: '00000000-0000-4000-8000-000000000504',
  intlStageId: '00000000-0000-4000-8000-000000000505',

  teams: {
    canon: '00000000-0000-4000-8000-0000000000a1',
    cotonSport: '00000000-0000-4000-8000-0000000000a2',
    tpMazembe: '00000000-0000-4000-8000-0000000000a3',
    esperance: '00000000-0000-4000-8000-0000000000a4',
  },

  players: {
    onana: '00000000-0000-4000-8000-0000000000d1',
    aboubakar: '00000000-0000-4000-8000-0000000000d2',
    bolingi: '00000000-0000-4000-8000-0000000000d3',
    khenissi: '00000000-0000-4000-8000-0000000000d4',
  },

  referees: {
    main: '00000000-0000-4000-8000-0000000000e1',
    assistant1: '00000000-0000-4000-8000-0000000000e2',
  },
} as const;

/** The four league teams, in a stable order. */
export const LEAGUE_TEAM_IDS = [
  SEED_IDS.teams.canon,
  SEED_IDS.teams.cotonSport,
  SEED_IDS.teams.tpMazembe,
  SEED_IDS.teams.esperance,
];
