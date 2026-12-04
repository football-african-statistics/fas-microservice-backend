import 'reflect-metadata';
import { config as dotenvConfig } from 'dotenv';
import { join } from 'path';

// Load the service's .env from an absolute path BEFORE importing anything that
// reads process.env (the DataSource). This makes the seed work no matter the
// cwd it is launched from — e.g. `pnpm --filter auth-service seed:superadmin`
// runs from the monorepo root, where a plain `.env` lookup would find nothing.
dotenvConfig({ path: join(__dirname, '../../../../.env') });

import type { DataSource } from 'typeorm';
// eslint-disable-next-line @typescript-eslint/no-var-requires
const { connectionSource } = require('../../config/typeorm.config') as {
  connectionSource: DataSource;
};

import { UserOrmEntity } from '../postgres/entities/user.orm-entity';
import { RoleOrmEntity } from '../postgres/entities/role.orm-entity';
import { UserRoleOrmEntity } from '../postgres/entities/user-role.orm-entity';

/**
 * Fixed UUID for the dev SUPER_ADMIN test account. Mirrored in
 * membership-service's seed so the user's subscription lines up cross-service.
 */
const SUPER_ADMIN_USER_ID = '00000000-0000-4000-8000-000000000f01';
const SUPER_ADMIN_EMAIL = 'superadmin@fas-dev.site';

/**
 * Seeds a ready-to-use SUPER_ADMIN test account in dev so the web team can
 * exercise the admin panel end to end. Requires the RBAC seed (roles) to have
 * run first — the SUPER_ADMIN role must already exist. This only inserts a
 * users row + a user_roles link; it does NOT create a Cognito user, so signing
 * in still goes through the normal Cognito flow for that email.
 */
async function seed() {
  await connectionSource.initialize();
  console.log('🌱 Seeding SUPER_ADMIN test user...\n');

  const userRepo = connectionSource.getRepository(UserOrmEntity);
  const roleRepo = connectionSource.getRepository(RoleOrmEntity);
  const userRoleRepo = connectionSource.getRepository(UserRoleOrmEntity);

  const role = await roleRepo.findOne({ where: { code: 'SUPER_ADMIN' } });
  if (!role) {
    throw new Error('SUPER_ADMIN role not found — run `seed:rbac` first.');
  }

  // Upsert the user by fixed id (cognitoSub is a placeholder for dev).
  let user = await userRepo.findOne({ where: { id: SUPER_ADMIN_USER_ID } });
  if (!user) {
    user = await userRepo.save(
      userRepo.create({
        id: SUPER_ADMIN_USER_ID,
        cognitoSub: `dev-seed-${SUPER_ADMIN_USER_ID}`,
        email: SUPER_ADMIN_EMAIL,
        firstName: 'Super',
        lastName: 'Admin',
        country: 'CM',
      }),
    );
    console.log(`  ✓ user ${SUPER_ADMIN_EMAIL}`);
  } else {
    console.log(`  ⏭ user exists: ${SUPER_ADMIN_EMAIL}`);
  }

  // Link the SUPER_ADMIN role (idempotent via the unique composite constraint).
  const existingLink = await userRoleRepo.findOne({
    where: { userId: user.id, roleId: role.id },
  });
  if (!existingLink) {
    await userRoleRepo.save(userRoleRepo.create({ userId: user.id, roleId: role.id }));
    console.log('  ✓ role SUPER_ADMIN assigned');
  } else {
    console.log('  ⏭ role already assigned');
  }

  console.log('\n✅ SUPER_ADMIN seed completed!');
  await connectionSource.destroy();
}

seed().catch((err) => {
  console.error('❌ SUPER_ADMIN seed failed:', err);
  process.exit(1);
});
