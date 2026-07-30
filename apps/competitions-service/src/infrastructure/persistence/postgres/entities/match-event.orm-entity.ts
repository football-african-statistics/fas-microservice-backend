import { Entity, Column, PrimaryGeneratedColumn, CreateDateColumn, ManyToOne, JoinColumn } from 'typeorm';
import { MatchOrmEntity } from './match.orm-entity';

@Entity('match_events')
export class MatchEventOrmEntity {
  @PrimaryGeneratedColumn('uuid', { name: 'event_id' })
  id!: string;

  @ManyToOne(() => MatchOrmEntity)
  @JoinColumn({ name: 'match_id' })
  match!: MatchOrmEntity;

  @Column({ name: 'match_id' })
  matchId!: string;

  @Column({ length: 30, name: 'event_type', comment: 'GOAL | YELLOW_CARD | RED_CARD | SUBSTITUTION | PENALTY | OWN_GOAL' })
  eventType!: string;

  @Column({ type: 'int' })
  minute!: number;

  @Column({ type: 'int', name: 'added_time', nullable: true })
  addedTime?: number;

  @Column({ name: 'player_id', nullable: true })
  playerId?: string;

  @Column({ name: 'secondary_player_id', nullable: true, comment: 'Assist or substituted player' })
  secondaryPlayerId?: string;

  @Column({ name: 'team_id' })
  teamId!: string;

  @Column({ type: 'text', nullable: true })
  notes?: string;

  @CreateDateColumn()
  createdAt!: Date;
}
