import { OutcomeType } from '@interfaces/graphql/types/outcome.type';
import { Column, CreateDateColumn, Entity, Index, PrimaryGeneratedColumn } from 'typeorm';

/**
 * Append-only audit trail for editorial and administrative actions.
 *
 * The row stores the actor, the action, the affected resource and the scope
 * that authorized it. Entries are never updated or deleted by the application.
 */
@Entity('audit_logs')
@Index('idx_audit_logs_actor_created', ['actorSub', 'createdAt'])
@Index('idx_audit_logs_action_created', ['action', 'createdAt'])
@Index('idx_audit_logs_country_created', ['countryCode', 'createdAt'])
@Index('idx_audit_logs_competition_created', ['competitionId', 'createdAt'])
export class AuditLogOrmEntity {
  @PrimaryGeneratedColumn('uuid', { name: 'audit_log_id' })
  id!: string;

  @Column({ name: 'event_id', type: 'uuid', unique: true, nullable: true })
  eventId?: string;

  @Column({ name: 'actor_sub', length: 128 })
  actorSub!: string;

  @Column({ name: 'actor_email', length: 255, nullable: true })
  actorEmail?: string;

  @Column({ name: 'actor_role', length: 50 })
  actorRole!: string;

  @Column({ length: 120 })
  action!: string;

  @Column({ name: 'service_name', length: 80 })
  serviceName!: string;

  @Column({ name: 'entity_type', length: 80, nullable: true })
  entityType?: string;

  @Column({ name: 'entity_id', length: 120, nullable: true })
  entityId?: string;

  @Column({ name: 'country_code', length: 2, nullable: true })
  countryCode?: string;

  @Column({ name: 'competition_id', type: 'uuid', nullable: true })
  competitionId?: string;

  @Column({ name: 'payload_json', type: 'jsonb', nullable: true })
  payloadJson?: Record<string, unknown>;

  @Column({ type: 'varchar', length: 20, default: OutcomeType.SUCCESS })
  outcome!: OutcomeType;

  @Column({ name: 'error_message', type: 'text', nullable: true })
  errorMessage?: string;

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt!: Date;
}
