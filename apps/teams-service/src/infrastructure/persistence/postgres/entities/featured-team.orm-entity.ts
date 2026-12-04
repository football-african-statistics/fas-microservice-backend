import {
  Entity,
  Column,
  PrimaryGeneratedColumn,
  CreateDateColumn,
  UpdateDateColumn,
  ManyToOne,
  JoinColumn,
} from 'typeorm';
import type { Relation } from 'typeorm';
import type { TeamOrmEntity } from './team.orm-entity';

@Entity('featured_teams')
export class FeaturedTeamOrmEntity {
  @PrimaryGeneratedColumn('uuid', { name: 'featured_id' })
  id!: string;

  @ManyToOne('TeamOrmEntity', { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'team_id' })
  team!: Relation<TeamOrmEntity>;

  @Column({ name: 'team_id' })
  teamId!: string;

  @Column({ name: 'confederation_id' })
  confederationId!: string;

  @Column({ length: 255, nullable: true, name: 'featured_reason' })
  featuredReason?: string;

  @Column({ type: 'date', default: () => 'CURRENT_DATE', name: 'start_date' })
  startDate!: Date;

  @Column({ type: 'date', nullable: true, name: 'end_date' })
  endDate?: Date;

  @Column({ default: true, name: 'is_active' })
  isActive!: boolean;

  @CreateDateColumn()
  createdAt!: Date;

  @UpdateDateColumn()
  updatedAt!: Date;
}
