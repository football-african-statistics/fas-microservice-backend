import 'reflect-metadata';
import { config as dotenvConfig } from 'dotenv';
import { join } from 'path';

// Load the service's .env from an absolute path BEFORE importing anything that
// reads process.env (the DataSource). This makes the seed work no matter the
// cwd it is launched from — e.g. `pnpm --filter teams-service seed` runs from
// the monorepo root, where a plain `.env` lookup would find nothing.
dotenvConfig({ path: join(__dirname, '../../../../.env') });

// eslint-disable-next-line @typescript-eslint/no-var-requires
import type { DataSource } from 'typeorm';
const { connectionSource } = require('../../config/typeorm.config') as {
  connectionSource: DataSource;
};

import { TeamOrmEntity } from '../postgres/entities/team.orm-entity';
import { PlayerOrmEntity } from '../postgres/entities/player.orm-entity';
import { RefereeOrmEntity } from '../postgres/entities/referee.orm-entity';
import { PlayerInternationalCapOrmEntity } from '../postgres/entities/player-international-cap.orm-entity';
import { PlayerAchievementOrmEntity } from '../postgres/entities/player-achievement.orm-entity';
import { RefereeEvaluationOrmEntity } from '../postgres/entities/referee-evaluation.orm-entity';
import {
  teamsData,
  playersData,
  refereesData,
  playerCapsData,
  playerAchievementsData,
  refereeEvaluationsData,
} from './data/teams.data';

/**
 * Idempotency: remove rows this seed manages before re-inserting, so re-running
 * with a changed dataset doesn't leave orphans (old player ids) or duplicate the
 * auto-id rows (caps, achievements, evaluations). Scoped to the seeded team,
 * player and referee ids only — never touches unrelated data.
 */
async function cleanupTeamsSeed(ds: DataSource): Promise<void> {
  const teamIds = teamsData.map((t) => t.id);
  const playerIds = playersData.map((p) => p.id);
  const refereeIds = refereesData.map((r) => r.id);

  if (playerIds.length) {
    await ds.query('DELETE FROM player_international_caps WHERE player_id = ANY($1)', [playerIds]);
    await ds.query('DELETE FROM player_achievements WHERE player_id = ANY($1)', [playerIds]);
  }
  if (refereeIds.length) {
    await ds.query('DELETE FROM referee_performance_ratings WHERE referee_id = ANY($1)', [
      refereeIds,
    ]);
  }
  if (playerIds.length) await ds.query('DELETE FROM player WHERE player_id = ANY($1)', [playerIds]);
  if (refereeIds.length) {
    await ds.query('DELETE FROM referees WHERE referee_id = ANY($1)', [refereeIds]);
  }
  // Teams last (players reference team_id with SET NULL, but delete seeded ones).
  if (teamIds.length) await ds.query('DELETE FROM teams WHERE team_id = ANY($1)', [teamIds]);
  console.log('  ✓ cleaned previously seeded teams data');
}

/**
 * Seeds the teams-service database with a small, coherent dataset that exercises
 * the Sprint 5 tables: teams (incl. a national team with fifa_ranking), players
 * (with market_value / is_captain), referees, international caps, achievements
 * and referee performance ratings. UUIDs are fixed and shared with
 * competitions-service so cross-service references line up.
 */
async function seed() {
  await connectionSource.initialize();
  // NOTE: no synchronize() here — the schema is managed by the app/migrations.
  // The seed only inserts data, which is safe to run against a shared RDS.
  console.log('🌱 Seeding teams database...\n');

  await cleanupTeamsSeed(connectionSource);

  // Build real TeamOrmEntity instances with repo.create() so the
  // @BeforeInsert generateSlug() hook runs. Passing plain objects to save()
  // does not reliably fire entity listeners, which previously left seeded
  // teams with slug = NULL (breaking the non-null GraphQL slug field).
  const teamRepo = connectionSource.getRepository(TeamOrmEntity);
  await teamRepo.save(teamRepo.create(teamsData as never));
  console.log(`  ✓ ${teamsData.length} teams`);

  await connectionSource.getRepository(PlayerOrmEntity).save(playersData as never);
  console.log(`  ✓ ${playersData.length} players`);

  await connectionSource.getRepository(RefereeOrmEntity).save(refereesData as never);
  console.log(`  ✓ ${refereesData.length} referees`);

  await connectionSource
    .getRepository(PlayerInternationalCapOrmEntity)
    .save(playerCapsData as never);
  console.log(`  ✓ ${playerCapsData.length} international caps`);

  await connectionSource
    .getRepository(PlayerAchievementOrmEntity)
    .save(playerAchievementsData as never);
  console.log(`  ✓ ${playerAchievementsData.length} achievements`);

  await connectionSource
    .getRepository(RefereeEvaluationOrmEntity)
    .save(refereeEvaluationsData as never);
  console.log(`  ✓ ${refereeEvaluationsData.length} referee evaluations`);

  console.log('\n✅ Teams seed completed!');
  await connectionSource.destroy();
}

seed().catch((err) => {
  console.error('❌ Teams seed failed:', err);
  process.exit(1);
});
