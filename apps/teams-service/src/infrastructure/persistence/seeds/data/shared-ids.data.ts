/**
 * Fixed UUIDs shared across services so cross-service references line up.
 * These same constants are mirrored in competitions-service's seed
 * (apps/competitions-service/.../seeds/data/shared-ids.data.ts). Keep both in sync.
 */
export const SEED_IDS = {
  federationId: '00000000-0000-4000-8000-0000000000f1',
  seasonId: '00000000-0000-4000-8000-000000000501',

  teams: {
    canon: '00000000-0000-4000-8000-0000000000a1',
    cotonSport: '00000000-0000-4000-8000-0000000000a2',
    tpMazembe: '00000000-0000-4000-8000-0000000000a3',
    esperance: '00000000-0000-4000-8000-0000000000a4',
    cameroonNT: '00000000-0000-4000-8000-0000000000c1', // national team
  },

  players: {
    onana: '00000000-0000-4000-8000-0000000000d1', // Canon
    aboubakar: '00000000-0000-4000-8000-0000000000d2', // Coton Sport
    bolingi: '00000000-0000-4000-8000-0000000000d3', // TP Mazembe
    khenissi: '00000000-0000-4000-8000-0000000000d4', // Esperance
  },

  referees: {
    main: '00000000-0000-4000-8000-0000000000e1',
    assistant1: '00000000-0000-4000-8000-0000000000e2',
  },
} as const;
