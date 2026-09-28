import 'reflect-metadata';
import 'dotenv/config';
import { connectionSource } from '../../config/typeorm.config';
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
 * Seeds the teams-service database with a small, coherent dataset that exercises
 * the Sprint 5 tables: teams (incl. a national team with fifa_ranking), players
 * (with market_value / is_captain), referees, international caps, achievements
 * and referee performance ratings. UUIDs are fixed and shared with
 * competitions-service so cross-service references line up.
 */
async function seed() {
  await connectionSource.initialize();
  await connectionSource.synchronize(); // ensure schema exists in dev
  console.log('🌱 Seeding teams database...\n');

  await connectionSource.getRepository(TeamOrmEntity).save(teamsData as never);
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
