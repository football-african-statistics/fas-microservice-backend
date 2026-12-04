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
import type { TeamOrmEntity } from './team.orm-entity';

@Entity('player_international_caps')
export class PlayerInternationalCapOrmEntity {
  @PrimaryGeneratedColumn('uuid', { name: 'cap_id' })
  id!: string;

  @ManyToOne('PlayerOrmEntity', 'internationalCaps', { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'player_id' })
  player!: Relation<PlayerOrmEntity>;

  @Column({ name: 'player_id' })
  playerId!: string;

  @Column({ type: 'date', nullable: true })
  date?: Date;

  /** The player's national team for this cap (FK, required). */
  @ManyToOne('TeamOrmEntity', { onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'team_id' })
  team!: Relation<TeamOrmEntity>;

  @Column({ name: 'team_id' })
  teamId!: string;

  /** The opponent team (FK, optional). */
  @ManyToOne('TeamOrmEntity', { onDelete: 'SET NULL', nullable: true })
  @JoinColumn({ name: 'opponent_team_id' })
  opponentTeam?: Relation<TeamOrmEntity>;

  @Column({ name: 'opponent_team_id', nullable: true })
  opponentTeamId?: string;

  @Column({ length: 150, nullable: true, name: 'competition' })
  competition?: string;

  @CreateDateColumn()
  createdAt!: Date;
}
