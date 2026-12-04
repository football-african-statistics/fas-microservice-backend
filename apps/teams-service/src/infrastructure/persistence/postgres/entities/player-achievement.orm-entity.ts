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

@Entity('player_achievements')
export class PlayerAchievementOrmEntity {
  @PrimaryGeneratedColumn('uuid', { name: 'achievement_id' })
  id!: string;

  @ManyToOne('PlayerOrmEntity', 'achievements', { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'player_id' })
  player!: Relation<PlayerOrmEntity>;

  @Column({ name: 'player_id' })
  playerId!: string;

  @Column({ length: 200 })
  title!: string;

  @Column({ name: 'achievement_year', nullable: true })
  year?: number;

  /** The team where the achievement was won (FK, optional). */
  @ManyToOne('TeamOrmEntity', { onDelete: 'SET NULL', nullable: true })
  @JoinColumn({ name: 'team_id' })
  team?: Relation<TeamOrmEntity>;

  @Column({ name: 'team_id', nullable: true })
  teamId?: string;

  @CreateDateColumn()
  createdAt!: Date;
}
