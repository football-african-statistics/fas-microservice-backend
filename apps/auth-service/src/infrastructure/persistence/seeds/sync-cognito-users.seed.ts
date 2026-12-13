import { config as dotenvConfig } from 'dotenv';
import {
  CognitoIdentityProviderClient,
  ListUsersCommand,
} from '@aws-sdk/client-cognito-identity-provider';
import { connectionSource } from '../../config/typeorm.config';
import { UserOrmEntity } from '../postgres/entities/user.orm-entity';
import { RoleOrmEntity } from '../postgres/entities/role.orm-entity';
import { UserRoleOrmEntity } from '../postgres/entities/user-role.orm-entity';

dotenvConfig({ path: '.env' });

const ROLE_MAP: Record<string, string> = {
  VIEWER: 'PUBLIC',
  // Legacy Cognito ADMIN maps to the new platform administrator role, not to
  // the infrastructure-level SUPER_ADMIN.
  ADMIN: 'ADMIN',
  EDITOR: 'CLUB_ADMIN',
};

function resolveRoleCode(cognitoRole: string | undefined): string {
  const raw = cognitoRole || 'PUBLIC';
  return ROLE_MAP[raw] || raw;
}

async function syncCognitoUsers() {
  const region = process.env.AWS_COGNITO_REGION || 'eu-west-3';
  const userPoolId = process.env.COGNITO_USER_POOL_ID!;

  if (!userPoolId) {
    console.error('ERROR: COGNITO_USER_POOL_ID not set');
    process.exit(1);
  }

  const ds = connectionSource;
  await ds.initialize();
  console.log('Connected to database');

  const userRepo = ds.getRepository(UserOrmEntity);
  const roleRepo = ds.getRepository(RoleOrmEntity);
  const userRoleRepo = ds.getRepository(UserRoleOrmEntity);

  const cognito = new CognitoIdentityProviderClient({
    region,
    ...(process.env.AWS_COGNITO_ACCESS_KEY_ID && {
      credentials: {
        accessKeyId: process.env.AWS_COGNITO_ACCESS_KEY_ID,
        secretAccessKey: process.env.AWS_COGNITO_SECRET_ACCESS_KEY!,
      },
    }),
  });

  let paginationToken: string | undefined;
  let synced = 0;
  let skipped = 0;

  do {
    const result = await cognito.send(
      new ListUsersCommand({
        UserPoolId: userPoolId,
        Limit: 60,
        PaginationToken: paginationToken,
      }),
    );

    for (const cognitoUser of result.Users || []) {
      const sub = cognitoUser.Username!;
      const email = cognitoUser.Attributes?.find((a) => a.Name === 'email')?.Value;
      const roleAttr = cognitoUser.Attributes?.find((a) => a.Name === 'custom:role')?.Value;
      const roleCode = resolveRoleCode(roleAttr);

      if (!email) {
        console.log(`  ⏭ Skipping ${sub} (no email)`);
        skipped++;
        continue;
      }

      // Find the role in DB
      const roleEntity = await roleRepo.findOne({ where: { code: roleCode } });
      const fallbackRole = roleEntity || (await roleRepo.findOne({ where: { code: 'PUBLIC' } }));

      if (!fallbackRole) {
        console.log(`  ✗ No roles in DB — run seed:rbac first`);
        break;
      }

      const targetRole = roleEntity || fallbackRole;

      // Check if user exists in Postgres
      const existing = await userRepo.findOne({ where: { cognitoSub: sub } });

      if (existing) {
        // User exists — check if has user_roles assignment
        const hasRoles = await userRoleRepo.findOne({ where: { userId: existing.id } });
        if (!hasRoles) {
          await userRoleRepo.save(
            userRoleRepo.create({ userId: existing.id, roleId: targetRole.id }),
          );
          console.log(`  ✓ Assigned role: ${email} → ${targetRole.code}`);
          synced++;
        } else {
          console.log(`  ⏭ Already synced: ${email}`);
          skipped++;
        }
        continue;
      }

      // Create new user + assign role
      const user = await userRepo.save(userRepo.create({ cognitoSub: sub, email }));
      await userRoleRepo.save(userRoleRepo.create({ userId: user.id, roleId: targetRole.id }));
      console.log(`  ✓ Created: ${email} → ${targetRole.code}`);
      synced++;
    }

    paginationToken = result.PaginationToken;
  } while (paginationToken);

  console.log(`\n✅ Sync complete: ${synced} synced, ${skipped} skipped`);
  await ds.destroy();
}

syncCognitoUsers().catch((err) => {
  console.error('Sync failed:', err);
  process.exit(1);
});
