import {
  Entity,
  Column,
  PrimaryGeneratedColumn,
  CreateDateColumn,
  ManyToOne,
  JoinColumn,
} from 'typeorm';
import { CoachOrmEntity } from './coach.orm-entity';

@Entity('coach_history')
export class CoachHistoryOrmEntity {
  @PrimaryGeneratedColumn('uuid', { name: 'history_id' })
  id!: string;

  @ManyToOne(() => CoachOrmEntity, (coach) => coach.history, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'coach_id' })
  coach!: CoachOrmEntity;

  @Column({ name: 'coach_id' })
  coachId!: string;

  @Column({ length: 100, name: 'team_name' })
  teamName!: string;

  @Column({ length: 3, name: 'country_code' })
  countryCode!: string;

  @Column({ length: 50, default: 'Head Coach' })
  role!: string;

  @Column({ name: 'start_year' })
  startYear!: number;

  @Column({ nullable: true, name: 'end_year' })
  endYear?: number;

  @Column({ length: 100, nullable: true, name: 'achievement_badge' })
  achievementBadge?: string;

  @CreateDateColumn()
  createdAt!: Date;
}
