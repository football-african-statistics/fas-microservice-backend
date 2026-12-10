import { Column, CreateDateColumn, Entity, Index, PrimaryGeneratedColumn } from 'typeorm';
import { FascastRelatedEntityType } from '@domain/enums';

/**
 * Audit trail for cross-service references from FASCAST episodes.
 *
 * These rows are evidence only. The reconciliation job never deletes or
 * modifies the referenced episode; a human decides what to do with MISSING.
 */
@Entity('fascast_reference_audit')
@Index('idx_fascast_reference_audit_episode', ['episodeId', 'checkedAt'])
export class FascastReferenceAuditOrmEntity {
  @PrimaryGeneratedColumn('uuid', { name: 'audit_id' })
  id!: string;

  @Column({ name: 'episode_id' })
  episodeId!: string;

  @Column({ type: 'enum', enum: FascastRelatedEntityType, name: 'related_entity_type' })
  relatedEntityType!: FascastRelatedEntityType;

  @Column({ name: 'related_entity_id' })
  relatedEntityId!: string;

  @Column({ length: 24, name: 'status' })
  status!: 'VALID' | 'MISSING' | 'SERVICE_UNAVAILABLE' | 'UNSUPPORTED';

  @Column({ type: 'text', nullable: true })
  details?: string;

  @CreateDateColumn({ name: 'checked_at' })
  checkedAt!: Date;
}
