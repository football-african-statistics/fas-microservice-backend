import {
  CLUBS,
  NATIONAL_TEAMS,
  FEDERATION_IDS,
  REFEREE_IDS,
  playerId,
  PLAYERS_PER_CLUB,
} from './shared-ids.data';

/**
 * Rich, deterministic dataset for teams-service: 8 NPFL clubs + 3 national
 * teams, ~11 players per club, referees, caps, achievements and evaluations.
 * Everything is generated from stable pools so re-running is idempotent and the
 * UUIDs match competitions-service (via shared-ids).
 */

// ── Name pools (realistic West/Central African names) ────────────────────────
const FIRST_NAMES = [
  'Chinedu',
  'Emeka',
  'Ibrahim',
  'Musa',
  'Sadio',
  'Kwame',
  'Kofi',
  'Yaw',
  'Samuel',
  'Victor',
  'Ahmed',
  'Mohammed',
  'Daniel',
  'Peter',
  'John',
  'Frank',
  'Stephen',
  'Ismael',
  'Bright',
  'Osei',
  'Abdoulaye',
  'Cheikh',
  'Serge',
  'Vincent',
  'André',
  'Thomas',
  'Franck',
  'Alex',
  'Wilfried',
  'Riyad',
  'Hakim',
  'Kelechi',
  'Ola',
];
const LAST_NAMES = [
  'Okafor',
  'Eze',
  'Okonkwo',
  'Balogun',
  'Adeyemi',
  'Mensah',
  'Owusu',
  'Asante',
  'Diallo',
  'Traoré',
  'Koné',
  'Touré',
  'Mane',
  'Sarr',
  'Osei',
  'Boateng',
  'Aubameyang',
  'Mbappe',
  'Aboubakar',
  'Onana',
  'Ekambi',
  'Choupo',
  'Partey',
  'Ayew',
  'Kudus',
  'Iheanacho',
  'Osimhen',
  'Lookman',
  'Chukwueze',
  'Ndidi',
  'Aina',
  'Musa',
  'Ndoye',
  'Sowe',
];
const POSITIONS = ['GOALKEEPER', 'DEFENDER', 'MIDFIELDER', 'FORWARD'] as const;
const FEET = ['LEFT', 'RIGHT', 'RIGHT', 'RIGHT', 'AMBIDEXTROUS'] as const; // right-biased

// ── Deterministic pseudo-random (seeded) so re-runs produce identical data ────
function rng(seed: number) {
  let s = seed % 2147483647;
  if (s <= 0) s += 2147483646;
  return () => (s = (s * 16807) % 2147483647) / 2147483647;
}

/** Position by slot: 1 GK, 4 DEF, 4 MID, 2 FWD for an 11-man squad. */
function positionForSlot(slot: number): (typeof POSITIONS)[number] {
  if (slot === 0) return 'GOALKEEPER';
  if (slot <= 4) return 'DEFENDER';
  if (slot <= 8) return 'MIDFIELDER';
  return 'FORWARD';
}

interface PlayerSeed {
  id: string;
  teamId: string;
  firstName: string;
  lastName: string;
  dateOfBirth: string;
  nationality: string;
  position: string;
  shirtNumber: number;
  heightCm: number;
  weightKg: number;
  preferredFoot: string;
  marketValue: number;
  isCaptain: boolean;
  isActive: boolean;
}

// ── Teams: 8 clubs + 3 national teams ────────────────────────────────────────
export const teamsData = [
  ...CLUBS.map((c) => ({
    id: c.id,
    federationId: FEDERATION_IDS.nigeria,
    name: c.name,
    isNationalTeam: false,
    teamGender: 'MASCULINE',
  })),
  ...NATIONAL_TEAMS.map((n) => ({
    id: n.id,
    federationId: n.federationId,
    name: n.name,
    isNationalTeam: true,
    teamGender: 'MASCULINE',
    fifaRanking: n.fifaRanking,
  })),
];

// ── Players: PLAYERS_PER_CLUB per club, generated deterministically ───────────
export const playersData: PlayerSeed[] = CLUBS.flatMap((club) => {
  const rand = rng(1000 + club.index * 97);
  return Array.from({ length: PLAYERS_PER_CLUB }, (_, slot): PlayerSeed => {
    const fn = FIRST_NAMES[(club.index * 7 + slot * 3) % FIRST_NAMES.length];
    const ln = LAST_NAMES[(club.index * 5 + slot * 11) % LAST_NAMES.length];
    const position = positionForSlot(slot);
    const birthYear = 1992 + ((club.index + slot) % 12); // ages ~22-34
    const month = ((slot * 7) % 12) + 1;
    const day = ((slot * 13) % 27) + 1;
    // Forwards/attackers carry higher market values.
    const base =
      position === 'FORWARD' ? 6_000_000 : position === 'MIDFIELDER' ? 3_500_000 : 2_000_000;
    const marketValue = Math.round((base + rand() * base) / 100_000) * 100_000;
    return {
      id: playerId(club.index, slot),
      teamId: club.id,
      firstName: fn,
      lastName: ln,
      dateOfBirth: `${birthYear}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`,
      nationality: 'NGA',
      position,
      shirtNumber: slot + 1,
      heightCm: 170 + Math.round(rand() * 22),
      weightKg: 65 + Math.round(rand() * 20),
      preferredFoot: FEET[Math.floor(rand() * FEET.length)],
      marketValue,
      isCaptain: slot === 5, // one captain per club
      isActive: true,
    };
  });
});

// ── Referees: 6 officials in the Nigeria federation ──────────────────────────
const REF_NAMES: [string, string, string][] = [
  ['Bakary', 'Gassama', 'GAM'],
  ['Janny', 'Sikazwe', 'ZAM'],
  ['Victor', 'Gomes', 'RSA'],
  ['Mustapha', 'Ghorbal', 'ALG'],
  ['Dahane', 'Beida', 'MTN'],
  ['Pacifique', 'Ndabihawenimana', 'BDI'],
];
export const refereesData = REFEREE_IDS.map((id, i) => ({
  id,
  federationId: FEDERATION_IDS.nigeria,
  firstName: REF_NAMES[i][0],
  lastName: REF_NAMES[i][1],
  dateOfBirth: `${1978 + i}-0${(i % 9) + 1}-1${i % 9}`,
  badgeType: i < 3 ? 'FIFA_INTERNATIONAL' : 'NATIONAL_A',
  nationality: REF_NAMES[i][2],
  city: 'Lagos',
  isFifaBadge: i < 3,
  refereeDivision: 1,
}));

// ── International caps: top forwards of each club capped for Nigeria ──────────
const nigeria = NATIONAL_TEAMS[0];
const cameroon = NATIONAL_TEAMS[1];
export const playerCapsData = CLUBS.flatMap((club) => {
  // slot 9 & 10 are forwards — give them a couple of caps each.
  return [9, 10].flatMap((slot) => [
    {
      playerId: playerId(club.index, slot),
      teamId: nigeria.id,
      opponentTeamId: cameroon.id,
      date: '2026-03-20',
      competition: 'AFCON Qualifier',
    },
    {
      playerId: playerId(club.index, slot),
      teamId: nigeria.id,
      opponentTeamId: cameroon.id,
      date: '2026-06-08',
      competition: 'Friendly',
    },
  ]);
});

// ── Achievements: one per club captain + a couple of marquee ones ────────────
export const playerAchievementsData = CLUBS.map((club) => ({
  playerId: playerId(club.index, 5), // captain
  title: 'NPFL Champion 2025',
  year: 2025,
  teamId: club.id,
}));

// ── Referee evaluations (CONFIDENTIAL) for the FIFA-badge officials ──────────
export const refereeEvaluationsData = REFEREE_IDS.slice(0, 3).map((id, i) => ({
  refereeId: id,
  gameControl: 8 - (i % 2),
  ruleApplication: 9 - (i % 2),
  positioning: 7 + (i % 2),
  communication: 8,
  overallScore: 8.0,
  physicalCondition: 85 + i,
  conflictedDecisions: i,
  reportNotes: 'Solid performance; consistent positioning and clear communication.',
  dataTier: 'CONFIDENTIAL',
}));
