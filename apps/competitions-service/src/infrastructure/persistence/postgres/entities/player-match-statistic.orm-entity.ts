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
 * Individual (player-level) statistics for one player in one match: minutes,
 * goals, assists, cards, shots, passes, fouls and distance covered. playerId and
 * teamId are cross-service UUIDs (teams-service), resolved by the frontend.
 *
 * A player cannot have duplicate statistics for the same match (unique
 * matchId+playerId), so a second submission updates the existing row.
 */
@Entity('player_match_statistic')
@Unique('uq_player_match', ['matchId', 'playerId'])
export class PlayerMatchStatisticOrmEntity {
  @PrimaryGeneratedColumn('uuid', { name: 'player_stat_id' })
  id!: string;

  @ManyToOne(() => MatchOrmEntity, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'match_id' })
  match!: MatchOrmEntity;

  @Column({ name: 'match_id' })
  matchId!: string;

  @Column({ name: 'player_id' })
  playerId!: string;

  @Column({ name: 'team_id' })
  teamId!: string;

  @Column({ type: 'int', name: 'minutes_played', default: 0 })
  minutesPlayed!: number;

  @Column({ type: 'int', default: 0 })
  goals!: number;

  @Column({ type: 'int', default: 0 })
  assists!: number;

  @Column({ type: 'int', name: 'shots_on_target', default: 0 })
  shotsOnTarget!: number;

  @Column({ type: 'int', name: 'shots_off_target', default: 0 })
  shotsOffTarget!: number;

  @Column({ type: 'int', name: 'passes_completed', default: 0 })
  passesCompleted!: number;

  @Column({ type: 'int', name: 'passes_total', default: 0 })
  passesTotal!: number;

  @Column({ type: 'int', name: 'fouls_committed', default: 0 })
  foulsCommitted!: number;

  @Column({ type: 'int', name: 'fouls_drawn', default: 0 })
  foulsDrawn!: number;

  @Column({ type: 'int', name: 'yellow_cards', default: 0 })
  yellowCards!: number;

  @Column({ type: 'int', name: 'red_cards', default: 0 })
  redCards!: number;

  @Column({
    type: 'numeric',
    precision: 4,
    scale: 2,
    name: 'distance_covered_km',
    default: 0,
  })
  distanceCoveredKm!: number;

  @Column({
    length: 20,
    name: 'data_tier',
    default: 'PUBLIC',
    comment: 'Security classification',
  })
  dataTier!: string;

  @CreateDateColumn()
  createdAt!: Date;

  @UpdateDateColumn()
  updatedAt!: Date;
}
