import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';

/**
 * Per-user delivery preferences for FP-71 notifications.
 *
 * Targets are stored as text arrays because they reference ids owned by other
 * microservices (competitions, teams, players) and cannot have physical FKs.
 * Empty target arrays mean "use my favourites", not "no deliveries".
 */
@Entity('user_notification_preferences')
@Index('uq_user_notification_preferences_user', ['userId'], { unique: true })
export class NotificationPreferenceOrmEntity {
  @PrimaryGeneratedColumn('uuid', { name: 'notification_preference_id' })
  id!: string;

  @Column({ name: 'user_id', type: 'uuid' })
  userId!: string;

  @Column({ name: 'goals_enabled', default: true })
  goalsEnabled!: boolean;

  @Column({ name: 'results_enabled', default: true })
  resultsEnabled!: boolean;

  @Column({ name: 'league_ids', type: 'uuid', array: true, default: () => "'{}'" })
  leagueIds!: string[];

  @Column({ name: 'club_ids', type: 'text', array: true, default: () => "'{}'" })
  clubIds!: string[];

  @Column({ name: 'player_ids', type: 'text', array: true, default: () => "'{}'" })
  playerIds!: string[];

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt!: Date;

  @UpdateDateColumn({ name: 'updated_at', type: 'timestamptz' })
  updatedAt!: Date;
}
