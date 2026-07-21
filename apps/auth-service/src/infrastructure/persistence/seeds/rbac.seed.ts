import { DataSource } from 'typeorm';
import { config as dotenvConfig } from 'dotenv';
import { RoleOrmEntity } from '../postgres/entities/role.orm-entity';
import { PermissionOrmEntity } from '../postgres/entities/permission.orm-entity';
import { UserOrmEntity } from '../postgres/entities/user.orm-entity';
import { UserRoleOrmEntity } from '../postgres/entities/user-role.orm-entity';

dotenvConfig({ path: '.env' });

const ROLES = [
  { code: 'SUPER_ADMIN', name: 'Super Administrator', description: 'Full platform access' },
  { code: 'CLUB_ADMIN', name: 'Club Administrator', description: 'Manage own club players and squads' },
  { code: 'REFEREE', name: 'Referee / Match Commissioner', description: 'Live match operations and sheet upload' },
  { code: 'COACH', name: 'Coach / Staff', description: 'View own team stats and standings' },
  { code: 'PREMIUM', name: 'Premium Subscriber', description: 'Full read access to stats and contacts' },
  { code: 'PUBLIC', name: 'Public User', description: 'Basic read-only access' },
];

const PERMISSIONS = [
  // Standings & fixtures
  { code: 'standings:read', module: 'standings', description: 'View standings and scorers' },
  { code: 'fixtures:read', module: 'fixtures', description: 'View fixtures and schedules' },
  // Teams
  { code: 'teams:read', module: 'teams', description: 'View team profiles' },
  { code: 'teams:write', module: 'teams', description: 'Create/update teams' },
  // Players
  { code: 'players:read', module: 'players', description: 'View player profiles' },
  { code: 'players:write', module: 'players', description: 'Create/update players (squad management)' },
  { code: 'players:contact', module: 'players', description: 'Access player contact info' },
  // Coaches
  { code: 'coaches:read', module: 'coaches', description: 'View coach profiles' },
  // Referees
  { code: 'referees:read', module: 'referees', description: 'View referee profiles' },
  // Stadiums
  { code: 'stadiums:read', module: 'stadiums', description: 'View stadium catalog' },
  // Transfers
  { code: 'transfers:read', module: 'transfers', description: 'View transfer history' },
  { code: 'transfers:postulate', module: 'transfers', description: 'Submit transfer requests' },
  // Matches
  { code: 'matches:live', module: 'matches', description: 'Start match and register live events' },
  { code: 'matches:upload_sheet', module: 'matches', description: 'Upload physical match sheet photo' },
  { code: 'matches:validate_extraction', module: 'matches', description: 'Validate OCR extraction and close sheet' },
  // Stats
  { code: 'stats:read_own', module: 'stats', description: 'View own performance stats' },
  { code: 'stats:read_full', module: 'stats', description: 'View all advanced performance metrics' },
  // Subscriptions
  { code: 'subscriptions:read_own', module: 'subscriptions', description: 'View own subscription status' },
  // KYC
  { code: 'kyc:read', module: 'kyc', description: 'View KYC verifications (admin)' },
  { code: 'kyc:read_own', module: 'kyc', description: 'View own KYC status' },
];

// Maps role code → array of permission codes (aligned with Excel matrix)
const ROLE_PERMISSION_MAP: Record<string, string[]> = {
  SUPER_ADMIN: ['*'], // Wildcard — resolved at guard level
  CLUB_ADMIN: [
    'players:read', 'players:write', 'players:contact',
    'teams:read', 'teams:write',
    'transfers:read', 'transfers:postulate',
    'standings:read', 'coaches:read', 'referees:read',
    'fixtures:read', 'stadiums:read', 'kyc:read',
  ],
  REFEREE: [
    'matches:live', 'matches:upload_sheet', 'matches:validate_extraction',
    'standings:read', 'teams:read', 'coaches:read', 'referees:read',
    'fixtures:read', 'stadiums:read',
  ],
  COACH: [
    'standings:read', 'teams:read', 'coaches:read', 'referees:read',
    'fixtures:read', 'stadiums:read', 'players:read', 'stats:read_own',
  ],
  PREMIUM: [
    'standings:read', 'teams:read', 'coaches:read', 'referees:read',
    'fixtures:read', 'stadiums:read', 'players:read', 'players:contact',
    'transfers:read', 'stats:read_full', 'subscriptions:read_own', 'kyc:read_own',
  ],
  PUBLIC: [
    'standings:read', 'teams:read', 'fixtures:read', 'stadiums:read',
  ],
};

async function seed() {
  const ds = new DataSource({
    type: 'postgres',
    host: process.env.POSTGRES_HOST || 'localhost',
    port: parseInt(process.env.POSTGRES_PORT ?? '5432', 10),
    username: process.env.POSTGRES_USER || 'fas',
    password: process.env.POSTGRES_PASSWORD || 'fas',
    database: process.env.POSTGRES_DB || 'fas_auth',
    entities: [RoleOrmEntity, PermissionOrmEntity, UserOrmEntity, UserRoleOrmEntity],
    synchronize: true,
  });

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
      const role = await roleRepo.findOne({ where: { code: roleCode }, relations: ['permissions'] });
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
