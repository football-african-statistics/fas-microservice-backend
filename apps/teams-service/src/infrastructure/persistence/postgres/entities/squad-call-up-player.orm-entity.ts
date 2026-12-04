import {
  Entity,
  Column,
  PrimaryGeneratedColumn,
  CreateDateColumn,
  ManyToOne,
  JoinColumn,
  Unique,
} from 'typeorm';
import type { Relation } from 'typeorm';
import { SquadCallUpOrmEntity } from './squad-call-up.orm-entity';

/**
 * A player included in a national-team call-up. playerId references a player in
 * this service. A player can appear at most once per call-up.
 */
@Entity('squad_call_up_players')
@Unique('uq_call_up_player', ['callUpId', 'playerId'])
export class SquadCallUpPlayerOrmEntity {
  @PrimaryGeneratedColumn('uuid', { name: 'call_up_player_id' })
  id!: string;

  @ManyToOne(() => SquadCallUpOrmEntity, (c) => c.players, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'call_up_id' })
  callUp!: Relation<SquadCallUpOrmEntity>;

  @Column({ name: 'call_up_id' })
  callUpId!: string;

  @Column({ name: 'player_id' })
  playerId!: string;

  @Column({ name: 'shirt_number', nullable: true })
  shirtNumber?: number;

  @Column({ name: 'is_captain', default: false })
  isCaptain!: boolean;

  @CreateDateColumn()
  createdAt!: Date;
}
