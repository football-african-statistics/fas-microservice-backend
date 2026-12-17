import { MigrationInterface, QueryRunner } from 'typeorm';

/** FP-71: per-user preferences and durable in-app notifications. */
export class Fp71Notifications20261217000000 implements MigrationInterface {
  name = 'Fp71Notifications20261217000000';

  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS user_notification_preferences (
        notification_preference_id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        goals_enabled boolean NOT NULL DEFAULT true,
        results_enabled boolean NOT NULL DEFAULT true,
        league_ids uuid[] NOT NULL DEFAULT '{}',
        club_ids text[] NOT NULL DEFAULT '{}',
        player_ids text[] NOT NULL DEFAULT '{}',
        created_at timestamptz NOT NULL DEFAULT now(),
        updated_at timestamptz NOT NULL DEFAULT now(),
        CONSTRAINT uq_user_notification_preferences_user UNIQUE (user_id)
      );
      CREATE INDEX IF NOT EXISTS idx_user_notification_preferences_user
        ON user_notification_preferences(user_id);

      CREATE TABLE IF NOT EXISTS user_notifications (
        user_notification_id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        event_id varchar(160) NOT NULL,
        notification_type varchar(20) NOT NULL,
        title varchar(120) NOT NULL,
        body text NOT NULL,
        data jsonb NOT NULL DEFAULT '{}',
        read_at timestamptz,
        created_at timestamptz NOT NULL DEFAULT now(),
        CONSTRAINT uq_user_notifications_event_user UNIQUE (user_id, event_id)
      );
      CREATE INDEX IF NOT EXISTS idx_user_notifications_user_created
        ON user_notifications(user_id, created_at);
    `);
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query('DROP TABLE IF EXISTS user_notifications');
    await queryRunner.query('DROP TABLE IF EXISTS user_notification_preferences');
  }
}
