/**
 * Sync Cognito users to local Postgres (users + user_roles).
 * Usage: cd apps/auth-service && pnpm seed:sync-cognito
 */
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

async function syncCognitoUsers() {
  const region = process.env.AWS_REGION || 'eu-west-3';
  const userPoolId = process.env.COGNITO_USER_POOL_ID!;

  if (!userPoolId) {
    console.error('ERROR: COGNITO_USER_POOL_ID not set');
    process.exit(1);
  }

  // Connect to Postgres
  const ds = connectionSource;
  await ds.initialize();
  console.log('Connected to database');

  const userRepo = ds.getRepository(UserOrmEntity);
  const roleRepo = ds.getRepository(RoleOrmEntity);
  const userRoleRepo = ds.getRepository(UserRoleOrmEntity);

  // Connect to Cognito
  const cognito = new CognitoIdentityProviderClient({ region });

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

      if (!email) {
        console.log(`  ⏭ Skipping ${sub} (no email)`);
        skipped++;
        continue;
      }

      // Check if already exists in Postgres
      const existing = await userRepo.findOne({ where: { cognitoSub: sub } });
      if (existing) {
        console.log(`  ⏭ Already exists: ${email}`);
        skipped++;
        continue;
      }

      // Create user in Postgres
      const user = await userRepo.save(userRepo.create({ cognitoSub: sub, email }));

      // Assign role
      const roleCode = roleAttr || 'PUBLIC';
      const role = await roleRepo.findOne({ where: { code: roleCode } });
      if (role) {
        await userRoleRepo.save(userRoleRepo.create({ userId: user.id, roleId: role.id }));
        console.log(`  ✓ Synced: ${email} → ${roleCode}`);
      } else {
        // Fallback to PUBLIC if role doesn't exist
        const publicRole = await roleRepo.findOne({ where: { code: 'PUBLIC' } });
        if (publicRole) {
          await userRoleRepo.save(userRoleRepo.create({ userId: user.id, roleId: publicRole.id }));
        }
        console.log(`  ✓ Synced: ${email} → PUBLIC (role '${roleCode}' not found)`);
      }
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
