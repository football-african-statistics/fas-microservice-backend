import {
  Entity,
  Column,
  PrimaryGeneratedColumn,
  CreateDateColumn,
  UpdateDateColumn,
  ManyToOne,
  JoinColumn,
  Unique,
} from 'typeorm';
import { MatchOrmEntity } from './match.orm-entity';

/**
 * The official assignment of one referee to a specific role in a match (the
 * "referee crew" / designación arbitral). One row per role per match.
 *
 * refereeId is a cross-service UUID (a person in teams/registry), resolved by
 * the frontend during review — same pattern as MatchLineup/MatchEvent. When the
 * referee is not yet in the registry, refereeName keeps the raw name.
 *
 * Assignments are created RESTRICTED (under reserve) and only become PUBLISHED
 * hours before the game, so the crew is not disclosed prematurely.
 */
@Entity('match_referee_assignments')
@Unique('uq_match_referee_role', ['matchId', 'role'])
export class MatchRefereeAssignmentOrmEntity {
  @PrimaryGeneratedColumn('uuid', { name: 'assignment_id' })
  id!: string;

  @ManyToOne(() => MatchOrmEntity, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'match_id' })
  match!: MatchOrmEntity;

  @Column({ name: 'match_id' })
  matchId!: string;

  @Column({ name: 'referee_id', nullable: true })
  refereeId?: string;

  @Column({
    length: 150,
    name: 'referee_name',
    nullable: true,
    comment: 'Raw referee name when referee_id is unresolved',
  })
  refereeName?: string;

  @Column({
    length: 20,
    comment:
      'MAIN | ASSISTANT_1 | ASSISTANT_2 | FOURTH_OFFICIAL | VAR | AVAR | COMMISSIONER | REFEREE_ASSESSOR',
  })
  role!: string;

  @Column({
    length: 20,
    default: 'RESTRICTED',
    comment: 'RESTRICTED (under reserve) | PUBLISHED (disclosed)',
  })
  status!: string;

  @CreateDateColumn()
  createdAt!: Date;

  @UpdateDateColumn()
  updatedAt!: Date;
}
