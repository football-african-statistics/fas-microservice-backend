import { UserNotificationType } from '@domain/types/user-notification.type';
import { Column, CreateDateColumn, Entity, Index, PrimaryGeneratedColumn } from 'typeorm';

/** Durable in-app notification delivered to a single user (FP-71). */
@Entity('user_notifications')
@Index('idx_user_notifications_user_created', ['userId', 'createdAt'])
@Index('uq_user_notifications_event_user', ['userId', 'eventId'], { unique: true })
export class UserNotificationOrmEntity {
  @PrimaryGeneratedColumn('uuid', { name: 'user_notification_id' })
  id!: string;

  @Column({ name: 'user_id', type: 'uuid' })
  userId!: string;

  @Column({ name: 'event_id', length: 160 })
  eventId!: string;

  @Column({ name: 'notification_type', type: 'varchar', length: 20 })
  type!: UserNotificationType;

  @Column({ length: 120 })
  title!: string;

  @Column({ type: 'text' })
  body!: string;

  @Column({ type: 'jsonb', default: () => "'{}'" })
  data!: Record<string, unknown>;

  @Column({ name: 'read_at', type: 'timestamptz', nullable: true })
  readAt?: Date | null;

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt!: Date;
}
