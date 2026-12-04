import {
  Entity,
  Column,
  PrimaryGeneratedColumn,
  CreateDateColumn,
  ManyToOne,
  JoinColumn,
} from 'typeorm';
import type { Relation } from 'typeorm';
import type { PlayerOrmEntity } from './player.orm-entity';
import { PlayerAttributeOrmEntity } from './player-attribute.orm-entity';

/**
 * A player's value for an attribute from the catalog.
 * - TECHNICAL attributes carry a numeric scoreValue (e.g. Passing = 87).
 * - FITNESS/PSYCHE/QUALITY attributes are flags (scoreValue null = just present).
 */
@Entity('player_attribute_score')
export class PlayerAttributeScoreOrmEntity {
  @PrimaryGeneratedColumn('uuid', { name: 'score_id' })
  id!: string;

  @ManyToOne('PlayerOrmEntity', 'attributeScores', { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'player_id' })
  player!: Relation<PlayerOrmEntity>;

  @Column({ name: 'player_id' })
  playerId!: string;

  @ManyToOne(() => PlayerAttributeOrmEntity, { onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'attribute_id' })
  attribute!: PlayerAttributeOrmEntity;

  @Column({ name: 'attribute_id' })
  attributeId!: string;

  @Column({ name: 'score_value', nullable: true })
  scoreValue?: number;

  @CreateDateColumn()
  createdAt!: Date;
}
