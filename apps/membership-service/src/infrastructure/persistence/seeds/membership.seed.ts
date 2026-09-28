import { DataSource } from 'typeorm';
import { join } from 'path';
import { config as dotenvConfig } from 'dotenv';
import { SubscriptionCategoryOrmEntity } from '../postgres/entities/subscription-category.orm-entity';
import { SubscriptionPlanOrmEntity } from '../postgres/entities/subscription-plan.orm-entity';
import { UserSubscriptionOrmEntity } from '../postgres/entities/user-subscription.orm-entity';

// Load the service's .env by absolute path so the seed works regardless of the
// cwd it is launched from (e.g. `pnpm --filter membership-service seed:membership`
// runs from the monorepo root, where a plain `.env` lookup finds nothing).
dotenvConfig({ path: join(__dirname, '../../../../.env') });

// The dev SUPER_ADMIN test account (mirrors auth-service's superadmin seed).
// NOTE: this service keys user_subscriptions.user_id by EMAIL — the
// `subscriptionProfileUser` query and the expiry job both match on the email.
const SUPER_ADMIN_EMAIL = 'superadmin@fas-dev.site';
const SUPER_ADMIN_SUBSCRIPTION_ID = '00000000-0000-4000-8000-000000000f02';

const dataSource = new DataSource({
  type: 'postgres',
  host: process.env.POSTGRES_HOST || 'localhost',
  port: parseInt(process.env.POSTGRES_PORT ?? '5432', 10),
  username: process.env.POSTGRES_USER || 'fas',
  password: process.env.POSTGRES_PASSWORD || 'fas',
  database: process.env.MEMBERSHIP_POSTGRES_DB || 'fas_membership',
  ssl: process.env.POSTGRES_SSL === 'true' ? { rejectUnauthorized: false } : false,
  entities: [SubscriptionCategoryOrmEntity, SubscriptionPlanOrmEntity, UserSubscriptionOrmEntity],
});

async function seed() {
  await dataSource.initialize();
  console.log('[Seed] Connected to database');

  const categoryRepo = dataSource.getRepository(SubscriptionCategoryOrmEntity);
  const planRepo = dataSource.getRepository(SubscriptionPlanOrmEntity);

  // --- Categories (Tiers) ---
  const categories = [
    { code: 'ENTERPRISE', displayName: 'Enterprise Tier', uiSortOrder: 1 },
    { code: 'MEDIA', displayName: 'Media Tier', uiSortOrder: 2 },
    { code: 'PROFESSIONAL', displayName: 'Professional Tier', uiSortOrder: 3 },
    { code: 'INSTITUTIONAL', displayName: 'Institutional Tier', uiSortOrder: 4 },
    { code: 'INDIVIDUAL_PRO', displayName: 'Individual Professional Tier', uiSortOrder: 5 },
    { code: 'INDIVIDUAL_PLAYER', displayName: 'Individual Player Tier', uiSortOrder: 6 },
    { code: 'FAN', displayName: 'Fan Tier', uiSortOrder: 7 },
  ];

  const savedCategories: Record<string, SubscriptionCategoryOrmEntity> = {};
  for (const cat of categories) {
    const existing = await categoryRepo.findOne({ where: { code: cat.code } });
    if (existing) {
      savedCategories[cat.code] = existing;
      console.log(`  [Skip] Category: ${cat.code}`);
    } else {
      savedCategories[cat.code] = await categoryRepo.save(categoryRepo.create(cat));
      console.log(`  [Created] Category: ${cat.code}`);
    }
  }

  // --- Plans ---
  const plans = [
    {
      code: 'CLUBS',
      name: 'Clubs',
      priceAnnual: 500,
      priceMonthly: 50,
      categoryCode: 'ENTERPRISE',
      roleCode: 'CLUB_ADMIN',
    },
    {
      code: 'BETTING',
      name: 'Betting Companies',
      priceAnnual: 500,
      priceMonthly: 50,
      categoryCode: 'ENTERPRISE',
      roleCode: 'BETTING',
    },
    {
      code: 'MEDIA',
      name: 'Media',
      priceAnnual: 250,
      priceMonthly: 25,
      categoryCode: 'MEDIA',
      roleCode: 'MEDIA',
    },
    {
      code: 'AGENTS',
      name: 'Agents',
      priceAnnual: 150,
      priceMonthly: 15,
      categoryCode: 'PROFESSIONAL',
      roleCode: 'AGENT',
    },
    {
      code: 'SCOUTS',
      name: 'Scouts',
      priceAnnual: 150,
      priceMonthly: 15,
      categoryCode: 'PROFESSIONAL',
      roleCode: 'SCOUT',
    },
    {
      code: 'ACADEMIES',
      name: 'Academies',
      priceAnnual: 50,
      priceMonthly: 5,
      categoryCode: 'INSTITUTIONAL',
      roleCode: 'ACADEMY',
    },
    {
      code: 'REFEREES',
      name: 'Referees',
      priceAnnual: 15,
      priceMonthly: 2,
      categoryCode: 'INDIVIDUAL_PRO',
      roleCode: 'REFEREE',
    },
    {
      code: 'COACHES',
      name: 'Coaches',
      priceAnnual: 15,
      priceMonthly: 2,
      categoryCode: 'INDIVIDUAL_PRO',
      roleCode: 'COACH',
    },
    {
      code: 'PLAYER_PKG1',
      name: 'Individual Player - Package 1 (Video)',
      priceAnnual: 25,
      priceMonthly: 3,
      categoryCode: 'INDIVIDUAL_PLAYER',
      roleCode: 'INDIVIDUAL_PLAYER',
    },
    {
      code: 'PLAYER_PKG2',
      name: 'Individual Player - Package 2 (Images)',
      priceAnnual: 15,
      priceMonthly: 2,
      categoryCode: 'INDIVIDUAL_PLAYER',
      roleCode: 'INDIVIDUAL_PLAYER',
    },
    {
      code: 'FANS',
      name: 'Fans',
      priceAnnual: 15,
      priceMonthly: 2,
      categoryCode: 'FAN',
      roleCode: 'FAN',
    },
  ];

  for (const plan of plans) {
    const existing = await planRepo.findOne({ where: { code: plan.code } });
    if (existing) {
      // Update priceMonthly if it was missing
      existing.priceMonthly = plan.priceMonthly;
      existing.roleCode = plan.roleCode;
      await planRepo.save(existing);
      console.log(
        `  [Updated] Plan: ${plan.code} (€${plan.priceAnnual}/yr, €${plan.priceMonthly}/mo)`,
      );
      continue;
    }

    await planRepo.save(
      planRepo.create({
        code: plan.code,
        name: plan.name,
        priceAnnual: plan.priceAnnual,
        priceMonthly: plan.priceMonthly,
        categoryId: savedCategories[plan.categoryCode].id,
        roleCode: plan.roleCode,
        requiresVerification: [
          'ACADEMIES',
          'REFEREES',
          'COACHES',
          'PLAYER_PKG1',
          'PLAYER_PKG2',
        ].includes(plan.code),
        hasContactAccess: ['CLUBS', 'BETTING', 'MEDIA', 'AGENTS'].includes(plan.code),
        hasTransferAccess: ['CLUBS', 'BETTING', 'MEDIA', 'AGENTS', 'SCOUTS'].includes(plan.code),
      }),
    );
    console.log(
      `  [Created] Plan: ${plan.code} (€${plan.priceAnnual}/yr, €${plan.priceMonthly}/mo) → role: ${plan.roleCode}`,
    );
  }

  // --- Active subscription for the dev SUPER_ADMIN test account ---
  // Gives the web team a user with an active subscription to exercise
  // `subscriptionProfileUser`. Tied to the CLUBS plan, valid for one year.
  const subscriptionRepo = dataSource.getRepository(UserSubscriptionOrmEntity);
  const clubsPlan = await planRepo.findOne({ where: { code: 'CLUBS' } });
  if (!clubsPlan) {
    console.log('  [Skip] CLUBS plan not found — cannot seed SUPER_ADMIN subscription');
  } else {
    const existingSub = await subscriptionRepo.findOne({
      where: { id: SUPER_ADMIN_SUBSCRIPTION_ID },
    });
    if (existingSub) {
      console.log(`  [Skip] Subscription for ${SUPER_ADMIN_EMAIL}`);
    } else {
      const now = new Date();
      const oneYearFromNow = new Date(now);
      oneYearFromNow.setFullYear(oneYearFromNow.getFullYear() + 1);
      await subscriptionRepo.save(
        subscriptionRepo.create({
          id: SUPER_ADMIN_SUBSCRIPTION_ID,
          userId: SUPER_ADMIN_EMAIL,
          planId: clubsPlan.id,
          status: 'ACTIVE',
          startDate: now,
          endDate: oneYearFromNow,
          autoRenew: true,
        }),
      );
      console.log(`  [Created] ACTIVE subscription for ${SUPER_ADMIN_EMAIL} (CLUBS, 1yr)`);
    }
  }

  console.log('\n[Seed] Done!');
  await dataSource.destroy();
}

seed().catch((e) => {
  console.error('[Seed] Error:', e);
  process.exit(1);
});
