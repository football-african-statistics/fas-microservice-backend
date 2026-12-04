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
 * Collective (team-level) statistics for one team in one match, e.g. possession,
 * shots, corners, fouls, offsides. teamId is a cross-service UUID (teams-service),
 * resolved by the frontend during review.
 *
 * A team cannot have duplicate statistics for the same match (unique matchId+teamId).
 */
@Entity('team_match_statistics')
@Unique('uq_team_match_stat', ['matchId', 'teamId'])
export class TeamMatchStatisticOrmEntity {
  @PrimaryGeneratedColumn('uuid', { name: 'team_match_statistic_id' })
  id!: string;

  @ManyToOne(() => MatchOrmEntity, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'match_id' })
  match!: MatchOrmEntity;

  @Column({ name: 'match_id' })
  matchId!: string;

  @Column({ name: 'team_id' })
  teamId!: string;

  @Column({ type: 'int', nullable: true, comment: 'Ball possession percentage (0-100)' })
  possession?: number;

  @Column({ type: 'int', nullable: true, name: 'total_shots' })
  totalShots?: number;

  @Column({ type: 'int', nullable: true, name: 'shots_on_target' })
  shotsOnTarget?: number;

  @Column({ type: 'int', nullable: true })
  corners?: number;

  @Column({ type: 'int', nullable: true })
  fouls?: number;

  @Column({ type: 'int', nullable: true })
  offsides?: number;

  @CreateDateColumn()
  createdAt!: Date;

  @UpdateDateColumn()
  updatedAt!: Date;
}
