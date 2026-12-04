import {
  Entity,
  Column,
  PrimaryGeneratedColumn,
  CreateDateColumn,
  UpdateDateColumn,
  ManyToOne,
  JoinColumn,
} from 'typeorm';
import type { Relation } from 'typeorm';
import type { RefereeOrmEntity } from './referee.orm-entity';

/**
 * A post-match performance evaluation of a referee, issued by a match
 * commissioner to feed the internal rating system. Reuses the canonical design
 * table `referee_performance_ratings` (Tabla 21), enriched with the four
 * qualitative competencies of FP-103.
 *
 * Qualitative competencies are scored 0-10; overallScore is their average.
 * physicalCondition (0-100) and conflictedDecisions come from the base design.
 * matchId and evaluatorId are cross-service UUIDs (a match in
 * competitions-service, the commissioner user in auth-service), stored as plain
 * UUIDs — the same cross-service pattern used elsewhere in teams-service.
 *
 * Evaluations are CONFIDENTIAL: only the technical committee may read them,
 * enforced at the resolver with role guards.
 */
@Entity('referee_performance_ratings')
export class RefereeEvaluationOrmEntity {
  @PrimaryGeneratedColumn('uuid', { name: 'rating_id' })
  id!: string;

  @ManyToOne('RefereeOrmEntity', { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'referee_id' })
  referee!: Relation<RefereeOrmEntity>;

  @Column({ name: 'referee_id' })
  refereeId!: string;

  @Column({ name: 'match_id', nullable: true, comment: 'Match evaluated (cross-service UUID)' })
  matchId?: string;

  @Column({
    name: 'evaluator_id',
    nullable: true,
    comment: 'Commissioner who issued the report (cross-service user UUID)',
  })
  evaluatorId?: string;

  @Column({ type: 'int', name: 'game_control', comment: 'Game control score (0-10)' })
  gameControl!: number;

  @Column({ type: 'int', name: 'rule_application', comment: 'Rule application score (0-10)' })
  ruleApplication!: number;

  @Column({ type: 'int', comment: 'Positioning score (0-10)' })
  positioning!: number;

  @Column({ type: 'int', comment: 'Communication score (0-10)' })
  communication!: number;

  @Column({
    type: 'numeric',
    precision: 4,
    scale: 2,
    name: 'overall_score',
    comment: 'Average of the four qualitative competency scores',
  })
  overallScore!: number;

  @Column({
    type: 'int',
    name: 'physical_condition',
    nullable: true,
    comment: 'Physical condition score (0-100), from the base design',
  })
  physicalCondition?: number;

  @Column({
    type: 'int',
    name: 'conflicted_decisions',
    default: 0,
    comment: 'Count of controversial/overturned decisions reviewed post-video',
  })
  conflictedDecisions!: number;

  @Column({ type: 'text', nullable: true, name: 'report_notes' })
  reportNotes?: string;

  @Column({
    length: 20,
    name: 'data_tier',
    default: 'CONFIDENTIAL',
    comment: 'Security classification: always CONFIDENTIAL (technical committee only)',
  })
  dataTier!: string;

  @CreateDateColumn()
  createdAt!: Date;

  @UpdateDateColumn()
  updatedAt!: Date;
}
