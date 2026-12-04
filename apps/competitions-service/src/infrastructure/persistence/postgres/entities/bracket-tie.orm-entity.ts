import {
  Entity,
  Column,
  PrimaryGeneratedColumn,
  CreateDateColumn,
  UpdateDateColumn,
  ManyToOne,
  JoinColumn,
} from 'typeorm';
import { StageOrmEntity } from './stage.orm-entity';

/**
 * A single knockout tie (matchup) within a cup bracket. The bracket is a tree
 * of ties: each tie points to the next tie (`nextTieId`) and the slot
 * (`nextSlot` = HOME|AWAY) where its winner is placed. Ties with a null team
 * are waiting for a winner from a previous round.
 *
 * - round: 1 = first round, increasing toward the final. `roundName` is a human
 *   label (e.g. "Round of 16", "Quarter-final", "Final").
 * - legs: 1 (single match) or 2 (home-and-away aggregate).
 * - homeTeamId/awayTeamId: cross-service team UUIDs (nullable until resolved).
 * - winnerTeamId: set when the tie is decided (advances to nextTie).
 */
@Entity('bracket_ties')
export class BracketTieOrmEntity {
  @PrimaryGeneratedColumn('uuid', { name: 'tie_id' })
  id!: string;

  @ManyToOne(() => StageOrmEntity, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'stage_id' })
  stage!: StageOrmEntity;

  @Column({ name: 'stage_id' })
  stageId!: string;

  @Column({ type: 'int', comment: '1 = first round, increasing toward the final' })
  round!: number;

  @Column({ length: 40, name: 'round_name', comment: 'e.g. Round of 16, Quarter-final, Final' })
  roundName!: string;

  @Column({
    type: 'int',
    name: 'order_in_round',
    comment: 'Position of this tie within its round (0-based)',
  })
  orderInRound!: number;

  @Column({ type: 'int', default: 1, comment: 'Number of legs: 1 (single) or 2 (home-and-away)' })
  legs!: number;

  @Column({ name: 'home_team_id', nullable: true })
  homeTeamId?: string;

  @Column({ name: 'away_team_id', nullable: true })
  awayTeamId?: string;

  @Column({ name: 'winner_team_id', nullable: true })
  winnerTeamId?: string;

  @Column({ name: 'next_tie_id', nullable: true, comment: 'Tie the winner advances to' })
  nextTieId?: string;

  @Column({
    length: 4,
    name: 'next_slot',
    nullable: true,
    comment: 'HOME | AWAY slot in the next tie',
  })
  nextSlot?: string;

  @CreateDateColumn()
  createdAt!: Date;

  @UpdateDateColumn()
  updatedAt!: Date;
}
