/**
 * Fixed, DETERMINISTIC UUIDs shared across services so cross-service references
 * line up. This exact file is mirrored in competitions-service
 * (apps/competitions-service/.../seeds/data/shared-ids.data.ts) — keep both in
 * sync. Because every id is derived from a stable formula, both services
 * generate identical UUIDs without hand-writing hundreds of literals.
 *
 * UUID layout: 00000000-0000-4000-8000-<12 hex>  (valid v4 shape).
 * The last 12 hex digits encode a "kind" nibble + a zero-padded index.
 */
function uuid(kind: string, index: number): string {
  // kind: up to 4 hex chars; index: fills the rest of the 12-hex tail.
  const tail = (kind + index.toString(16).padStart(12 - kind.length, '0')).slice(0, 12);
  return `00000000-0000-4000-8000-${tail}`;
}

// ── Singletons ──────────────────────────────────────────────────────────────
export const SEED_IDS = {
  federationId: uuid('f', 1), // Nigeria Football Federation (primary)
  seasonId: uuid('5', 1),

  // National league (NPFL) competition + its round-robin stage.
  competitionId: uuid('5', 2),
  stageId: uuid('5', 3),

  // International competition (AFCON) + group stage + knockout stage.
  intlCompetitionId: uuid('5', 4),
  intlStageId: uuid('5', 5),
  intlKnockoutStageId: uuid('5', 6),

  // National cup (single-elimination knockout among the 8 league clubs).
  cupCompetitionId: uuid('5', 7),
  cupStageId: uuid('5', 8),
} as const;

// ── Federations (one per country, for national teams) ────────────────────────
export const FEDERATION_IDS = {
  nigeria: uuid('f', 1),
  cameroon: uuid('f', 2),
  ghana: uuid('f', 3),
};

// ── Clubs: 8-team Nigeria Premier Football League (matches the web prototype) ─
export interface SeedClub {
  index: number;
  id: string;
  name: string;
  city: string;
}

export const CLUBS: SeedClub[] = [
  ['Lagos Islanders FC', 'Lagos'],
  ['Enyimba FC', 'Aba'],
  ['Kano Lions FC', 'Kano'],
  ['Enugu Coal FC', 'Enugu'],
  ['Abuja City FC', 'Abuja'],
  ['Ibadan Rangers FC', 'Ibadan'],
  ['Kaduna Warriors FC', 'Kaduna'],
  ['Port Harcourt Pirates FC', 'Port Harcourt'],
].map(([name, city], i) => ({ index: i, id: uuid('a', i + 1), name, city }));

// ── National teams (for AFCON + squads) ──────────────────────────────────────
export interface SeedNationalTeam {
  index: number;
  id: string;
  name: string;
  countryCode: string;
  federationId: string;
  fifaRanking: number;
}

export const NATIONAL_TEAMS: SeedNationalTeam[] = [
  { name: 'Nigeria', countryCode: 'NGA', federationId: FEDERATION_IDS.nigeria, fifaRanking: 28 },
  { name: 'Cameroon', countryCode: 'CMR', federationId: FEDERATION_IDS.cameroon, fifaRanking: 42 },
  { name: 'Ghana', countryCode: 'GHA', federationId: FEDERATION_IDS.ghana, fifaRanking: 61 },
].map((n, i) => ({ index: i, id: uuid('c', i + 1), ...n }));

// ── Referees ─────────────────────────────────────────────────────────────────
export const REFEREE_IDS = Array.from({ length: 6 }, (_, i) => uuid('e', i + 1));

/**
 * Deterministic player id from a team's index and the player's slot (0-based).
 * Both services compute the same value, so events/lineups/stats in competitions
 * reference real players seeded in teams-service.
 */
export function playerId(teamIndex: number, slot: number): string {
  // 'd' kind; encode team (2 hex) + slot (2 hex) → stable, collision-free.
  return uuid('d', teamIndex * 256 + slot + 1);
}

/** Players per club in the league seed. */
export const PLAYERS_PER_CLUB = 11;

/** League clubs in a stable order (their team ids). */
export const LEAGUE_TEAM_IDS = CLUBS.map((c) => c.id);

/** National team ids in a stable order. */
export const NATIONAL_TEAM_IDS = NATIONAL_TEAMS.map((n) => n.id);
