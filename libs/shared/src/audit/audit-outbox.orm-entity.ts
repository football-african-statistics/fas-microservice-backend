import { Column, CreateDateColumn, Entity, Index, PrimaryColumn } from 'typeorm';

/**
 * Local durable outbox for audit events. A row is committed with the business
 * mutation and delivered asynchronously to auth-service, so a Redis/HTTP
 * outage cannot silently erase the audit trail.
 */
@Entity('audit_outbox')
@Index('idx_audit_outbox_pending', ['publishedAt', 'nextAttemptAt'])
export class AuditOutboxOrmEntity {
  @PrimaryColumn('uuid', { name: 'event_id' })
  eventId!: string;

  @Column({ name: 'payload_json', type: 'jsonb' })
  payloadJson!: Record<string, unknown>;

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt!: Date;

  @Column({ name: 'published_at', type: 'timestamptz', nullable: true })
  publishedAt?: Date;

  @Column({ type: 'int', default: 0 })
  attempts!: number;

  @Column({ name: 'next_attempt_at', type: 'timestamptz', nullable: true })
  nextAttemptAt?: Date;

  @Column({ name: 'last_error', type: 'text', nullable: true })
  lastError?: string;
}
