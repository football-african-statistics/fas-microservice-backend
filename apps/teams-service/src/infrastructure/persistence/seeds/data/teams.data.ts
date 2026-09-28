import { SEED_IDS } from './shared-ids.data';

const fed = SEED_IDS.federationId;

export const teamsData = [
  {
    id: SEED_IDS.teams.canon,
    federationId: fed,
    name: 'Canon Yaoundé',
    isNationalTeam: false,
    teamGender: 'MASCULINE',
  },
  {
    id: SEED_IDS.teams.cotonSport,
    federationId: fed,
    name: 'Coton Sport',
    isNationalTeam: false,
    teamGender: 'MASCULINE',
  },
  {
    id: SEED_IDS.teams.tpMazembe,
    federationId: fed,
    name: 'TP Mazembe',
    isNationalTeam: false,
    teamGender: 'MASCULINE',
  },
  {
    id: SEED_IDS.teams.esperance,
    federationId: fed,
    name: 'Espérance de Tunis',
    isNationalTeam: false,
    teamGender: 'MASCULINE',
  },
  {
    id: SEED_IDS.teams.cameroonNT,
    federationId: fed,
    name: 'Cameroon',
    isNationalTeam: true,
    teamGender: 'MASCULINE',
    fifaRanking: 42,
  },
];

export const playersData = [
  {
    id: SEED_IDS.players.onana,
    teamId: SEED_IDS.teams.canon,
    firstName: 'André',
    lastName: 'Onana',
    dateOfBirth: '1996-04-02',
    nationality: 'CMR',
    position: 'GOALKEEPER',
    shirtNumber: 1,
    marketValue: 30000000,
    isCaptain: true,
  },
  {
    id: SEED_IDS.players.aboubakar,
    teamId: SEED_IDS.teams.cotonSport,
    firstName: 'Vincent',
    lastName: 'Aboubakar',
    dateOfBirth: '1992-01-22',
    nationality: 'CMR',
    position: 'FORWARD',
    shirtNumber: 10,
    marketValue: 8000000,
    isCaptain: true,
  },
  {
    id: SEED_IDS.players.bolingi,
    teamId: SEED_IDS.teams.tpMazembe,
    firstName: 'Jackson',
    lastName: 'Muleka',
    dateOfBirth: '1999-08-14',
    nationality: 'COD',
    position: 'FORWARD',
    shirtNumber: 9,
    marketValue: 4000000,
    isCaptain: false,
  },
  {
    id: SEED_IDS.players.khenissi,
    teamId: SEED_IDS.teams.esperance,
    firstName: 'Taha Yassine',
    lastName: 'Khenissi',
    dateOfBirth: '1992-01-06',
    nationality: 'TUN',
    position: 'FORWARD',
    shirtNumber: 11,
    marketValue: 2500000,
    isCaptain: false,
  },
];

export const refereesData = [
  {
    id: SEED_IDS.referees.main,
    federationId: SEED_IDS.federationId,
    firstName: 'Bakary',
    lastName: 'Gassama',
    dateOfBirth: '1979-02-17',
    badgeType: 'FIFA_INTERNATIONAL',
    nationality: 'GAM',
    city: 'Banjul',
    isFifaBadge: true,
    refereeDivision: 1,
  },
  {
    id: SEED_IDS.referees.assistant1,
    federationId: SEED_IDS.federationId,
    firstName: 'Jean-Claude',
    lastName: 'Birumushahu',
    dateOfBirth: '1985-06-10',
    badgeType: 'NATIONAL_A',
    nationality: 'BDI',
    city: 'Bujumbura',
    isFifaBadge: false,
    refereeDivision: 1,
  },
];

export const playerCapsData = [
  {
    playerId: SEED_IDS.players.onana,
    teamId: SEED_IDS.teams.cameroonNT,
    opponentTeamId: SEED_IDS.teams.esperance,
    date: '2025-01-15',
    competition: 'AFCON Qualifier',
  },
  {
    playerId: SEED_IDS.players.onana,
    teamId: SEED_IDS.teams.cameroonNT,
    opponentTeamId: SEED_IDS.teams.tpMazembe,
    date: '2025-03-20',
    competition: 'Friendly',
  },
  {
    playerId: SEED_IDS.players.aboubakar,
    teamId: SEED_IDS.teams.cameroonNT,
    opponentTeamId: SEED_IDS.teams.esperance,
    date: '2025-01-15',
    competition: 'AFCON Qualifier',
  },
];

export const playerAchievementsData = [
  {
    playerId: SEED_IDS.players.aboubakar,
    title: 'AFCON 2017 Winner',
    year: 2017,
    teamId: SEED_IDS.teams.cameroonNT,
  },
  { playerId: SEED_IDS.players.onana, title: 'CAF Champions League 2020', year: 2020 },
];

export const refereeEvaluationsData = [
  {
    refereeId: SEED_IDS.referees.main,
    gameControl: 8,
    ruleApplication: 9,
    positioning: 7,
    communication: 8,
    overallScore: 8.0,
    physicalCondition: 85,
    conflictedDecisions: 1,
    reportNotes: 'Solid control, minor positioning lapse in the second half.',
    dataTier: 'CONFIDENTIAL',
  },
];
