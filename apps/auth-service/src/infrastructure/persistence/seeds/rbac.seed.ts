import { config as dotenvConfig } from 'dotenv';
import { RoleOrmEntity } from '../postgres/entities/role.orm-entity';
import { PermissionOrmEntity } from '../postgres/entities/permission.orm-entity';
import { connectionSource } from '../../config/typeorm.config';

dotenvConfig({ path: '.env' });

const ROLES = [
  { code: 'SUPER_ADMIN', name: 'Super Administrator', description: 'Full platform access' },
  { code: 'ADMIN', name: 'Administrator', description: 'Platform administration' },
  {
    code: 'OPERATOR',
    name: 'Editorial Operator',
    description: 'Global editorial operation without security administration',
  },
  {
    code: 'EDITOR_COUNTRY',
    name: 'Country Editor',
    description: 'Editorial access to assigned countries',
  },
  {
    code: 'EDITOR_LEAGUE',
    name: 'League Editor',
    description: 'Editorial access to assigned competitions',
  },
  {
    code: 'CLUB_ADMIN',
    name: 'Club Administrator',
    description: 'Manage own club players and squads',
  },
  {
    code: 'REFEREE',
    name: 'Referee / Match Commissioner',
    description: 'Live match operations and sheet upload',
  },
  { code: 'COACH', name: 'Coach / Staff', description: 'View own team stats and standings' },
  {
    code: 'PREMIUM',
    name: 'Premium Subscriber',
    description: 'Full read access to stats and contacts',
  },
  { code: 'PUBLIC', name: 'Public User', description: 'Basic read-only access' },
];

const PERMISSIONS = [
  // Standings
  { code: 'standings:read', module: 'standings', description: 'Read standings and scorers tables' },
  // Fixtures
  {
    code: 'fixtures:read',
    module: 'fixtures',
    description: 'Read fixtures, schedules and matchdays',
  },
  { code: 'fixtures:create', module: 'fixtures', description: 'Create fixtures and matchdays' },
  { code: 'fixtures:update', module: 'fixtures', description: 'Update fixtures and matchdays' },
  // Teams
  { code: 'teams:read', module: 'teams', description: 'Read team profiles' },
  { code: 'teams:create', module: 'teams', description: 'Create teams' },
  { code: 'teams:update', module: 'teams', description: 'Update teams' },
  { code: 'teams:delete', module: 'teams', description: 'Delete teams' },
  // Players
  { code: 'players:read', module: 'players', description: 'Read player profiles' },
  { code: 'players:create', module: 'players', description: 'Create players (squad registration)' },
  { code: 'players:update', module: 'players', description: 'Update player data' },
  { code: 'players:delete', module: 'players', description: 'Delete players' },
  { code: 'players:contact', module: 'players', description: 'Access player contact information' },
  // Coaches
  { code: 'coaches:read', module: 'coaches', description: 'Read coach profiles' },
  { code: 'coaches:create', module: 'coaches', description: 'Create coach profiles' },
  { code: 'coaches:update', module: 'coaches', description: 'Update coach profiles' },
  { code: 'coaches:delete', module: 'coaches', description: 'Delete coach profiles' },
  // Referees
  { code: 'referees:read', module: 'referees', description: 'Read referee profiles' },
  { code: 'referees:create', module: 'referees', description: 'Create referee profiles' },
  { code: 'referees:update', module: 'referees', description: 'Update referee profiles' },
  { code: 'referees:delete', module: 'referees', description: 'Delete referee profiles' },
  // Stadiums
  { code: 'stadiums:read', module: 'stadiums', description: 'Read stadium catalog' },
  { code: 'stadiums:create', module: 'stadiums', description: 'Create stadiums' },
  { code: 'stadiums:update', module: 'stadiums', description: 'Update stadiums' },
  { code: 'stadiums:delete', module: 'stadiums', description: 'Delete stadiums' },
  // Transfers
  { code: 'transfers:read', module: 'transfers', description: 'Read transfer history' },
  { code: 'transfers:create', module: 'transfers', description: 'Create transfer requests' },
  {
    code: 'transfers:update',
    module: 'transfers',
    description: 'Update transfer status (approve/reject)',
  },
  { code: 'transfers:delete', module: 'transfers', description: 'Delete transfer records' },
  // Matches
  { code: 'matches:read', module: 'matches', description: 'Read match data' },
  {
    code: 'matches:create',
    module: 'matches',
    description: 'Create matches and register live events',
  },
  { code: 'matches:update', module: 'matches', description: 'Update match data and close match' },
  {
    code: 'matches:upload_sheet',
    module: 'matches',
    description: 'Upload physical match sheet photo',
  },
  {
    code: 'matches:validate_extraction',
    module: 'matches',
    description: 'Validate OCR extraction and close sheet',
  },
  // Stats
  { code: 'stats:read', module: 'stats', description: 'Read all advanced performance metrics' },
  { code: 'stats:read_own', module: 'stats', description: 'Read own performance stats only' },
  // Subscriptions
  {
    code: 'subscriptions:read',
    module: 'subscriptions',
    description: 'Read all subscriptions (admin)',
  },
  {
    code: 'subscriptions:read_own',
    module: 'subscriptions',
    description: 'Read own subscription status',
  },
  { code: 'subscriptions:create', module: 'subscriptions', description: 'Create subscriptions' },
  {
    code: 'subscriptions:update',
    module: 'subscriptions',
    description: 'Update subscription status',
  },
  // KYC
  { code: 'kyc:read', module: 'kyc', description: 'Read all KYC verifications (admin)' },
  { code: 'kyc:read_own', module: 'kyc', description: 'Read own KYC verification status' },
  { code: 'kyc:create', module: 'kyc', description: 'Submit KYC verification' },
  {
    code: 'kyc:update',
    module: 'kyc',
    description: 'Update KYC verification status (approve/reject)',
  },
];

// Maps role code → permission codes (aligned with Excel matrix)
const ROLE_PERMISSION_MAP: Record<string, string[]> = {
  SUPER_ADMIN: ['*'], // Wildcard — full access
  ADMIN: ['*'], // Global administrator (guards enforce the same rule)
  OPERATOR: [
    'standings:read',
    'fixtures:read',
    'fixtures:create',
    'fixtures:update',
    'teams:read',
    'teams:create',
    'teams:update',
    'players:read',
    'players:create',
    'players:update',
    'players:contact',
    'coaches:read',
    'coaches:create',
    'coaches:update',
    'referees:read',
    'referees:create',
    'referees:update',
    'stadiums:read',
    'stadiums:create',
    'stadiums:update',
    'transfers:read',
    'transfers:create',
    'transfers:update',
    'competitions:read',
    'competitions:international',
    'matches:read',
    'matches:create',
    'matches:update',
    'academies:read',
    'academies:create',
    'academies:update',
    'agents:read',
    'agents:contact',
    'stats:read',
    'audit:read',
  ],
  EDITOR_COUNTRY: [
    'standings:read',
    'fixtures:read',
    'fixtures:create',
    'fixtures:update',
    'teams:read',
    'teams:create',
    'teams:update',
    'players:read',
    'players:create',
    'players:update',
    'players:contact',
    'coaches:read',
    'coaches:create',
    'coaches:update',
    'referees:read',
    'referees:create',
    'referees:update',
    'stadiums:read',
    'stadiums:create',
    'stadiums:update',
    'transfers:read',
    'transfers:create',
    'transfers:update',
    'competitions:read',
    'competitions:international',
    'matches:read',
    'matches:create',
    'matches:update',
    'academies:read',
    'academies:create',
    'academies:update',
    'agents:read',
    'agents:contact',
  ],
  EDITOR_LEAGUE: [
    'standings:read',
    'fixtures:read',
    'fixtures:create',
    'fixtures:update',
    'teams:read',
    'teams:create',
    'teams:update',
    'players:read',
    'players:create',
    'players:update',
    'players:contact',
    'coaches:read',
    'coaches:create',
    'coaches:update',
    'referees:read',
    'referees:create',
    'referees:update',
    'stadiums:read',
    'stadiums:create',
    'stadiums:update',
    'transfers:read',
    'transfers:create',
    'transfers:update',
    'competitions:read',
    'competitions:international',
    'matches:read',
    'matches:create',
    'matches:update',
    'academies:read',
    'academies:create',
    'academies:update',
    'agents:read',
    'agents:contact',
  ],
  CLUB_ADMIN: [
    'standings:read',
    'fixtures:read',
    'teams:read',
    'teams:create',
    'teams:update',
    'players:read',
    'players:create',
    'players:update',
    'players:contact',
    'coaches:read',
    'referees:read',
    'stadiums:read',
    'transfers:read',
    'transfers:create',
    'matches:read',
    'kyc:read',
  ],
  REFEREE: [
    'standings:read',
    'fixtures:read',
    'teams:read',
    'coaches:read',
    'referees:read',
    'stadiums:read',
    'matches:read',
    'matches:create',
    'matches:update',
    'matches:upload_sheet',
    'matches:validate_extraction',
  ],
  COACH: [
    'standings:read',
    'fixtures:read',
    'teams:read',
    'players:read',
    'coaches:read',
    'referees:read',
    'stadiums:read',
    'matches:read',
    'stats:read_own',
  ],
  PREMIUM: [
    'standings:read',
    'fixtures:read',
    'teams:read',
    'players:read',
    'players:contact',
    'coaches:read',
    'referees:read',
    'stadiums:read',
    'transfers:read',
    'matches:read',
    'stats:read',
    'subscriptions:read_own',
    'kyc:read_own',
  ],
  PUBLIC: ['standings:read', 'fixtures:read', 'teams:read', 'stadiums:read', 'matches:read'],
};

async function seed() {
  const ds = connectionSource;
  await ds.initialize();
  console.log('Connected to database');

  const roleRepo = ds.getRepository(RoleOrmEntity);
  const permRepo = ds.getRepository(PermissionOrmEntity);

  // Seed roles
  for (const r of ROLES) {
    const exists = await roleRepo.findOne({ where: { code: r.code } });
    if (!exists) {
      await roleRepo.save(roleRepo.create(r));
      console.log(`  ✓ Role: ${r.code}`);
    } else {
      console.log(`  ⏭ Role exists: ${r.code}`);
    }
  }

  // Seed permissions
  for (const p of PERMISSIONS) {
    const exists = await permRepo.findOne({ where: { code: p.code } });
    if (!exists) {
      await permRepo.save(permRepo.create(p));
      console.log(`  ✓ Permission: ${p.code}`);
    } else {
      console.log(`  ⏭ Permission exists: ${p.code}`);
    }
  }

  // Seed role_permissions (matrix)
  for (const [roleCode, permCodes] of Object.entries(ROLE_PERMISSION_MAP)) {
    if (permCodes.includes('*')) {
      // SUPER_ADMIN gets all permissions
      const role = await roleRepo.findOne({
        where: { code: roleCode },
        relations: ['permissions'],
      });
      if (role) {
        const allPerms = await permRepo.find();
        role.permissions = allPerms;
        await roleRepo.save(role);
        console.log(`  ✓ ${roleCode} → ALL permissions (${allPerms.length})`);
      }
      continue;
    }

    const role = await roleRepo.findOne({ where: { code: roleCode }, relations: ['permissions'] });
    if (!role) continue;

    const perms = await permRepo.find();
    role.permissions = perms.filter((p) => permCodes.includes(p.code));
    await roleRepo.save(role);
    console.log(`  ✓ ${roleCode} → ${role.permissions.length} permissions`);
  }

  console.log('\n✅ RBAC seed complete');
  await ds.destroy();
}

seed().catch((err) => {
  console.error('Seed failed:', err);
  process.exit(1);
});
