import { Entity, Column, PrimaryGeneratedColumn, UpdateDateColumn, ManyToOne, JoinColumn, Unique } from 'typeorm';
import { StageOrmEntity } from './stage.orm-entity';

@Entity('standings')
@Unique('uq_standing_team_stage', ['stageId', 'teamId'])
export class StandingOrmEntity {
  @PrimaryGeneratedColumn('uuid', { name: 'standing_id' })
  id!: string;

  @ManyToOne(() => StageOrmEntity)
  @JoinColumn({ name: 'stage_id' })
  stage!: StageOrmEntity;

  @Column({ name: 'stage_id' })
  stageId!: string;

  @Column({ name: 'team_id' })
  teamId!: string;

  @Column({ type: 'int', default: 0 })
  played!: number;

  @Column({ type: 'int', default: 0 })
  won!: number;

  @Column({ type: 'int', default: 0 })
  drawn!: number;

  @Column({ type: 'int', default: 0 })
  lost!: number;

  @Column({ type: 'int', default: 0, name: 'goals_for' })
  goalsFor!: number;

  @Column({ type: 'int', default: 0, name: 'goals_against' })
  goalsAgainst!: number;

  @Column({ type: 'int', default: 0, name: 'goal_difference' })
  goalDifference!: number;

  @Column({ type: 'int', default: 0 })
  points!: number;

  @Column({ type: 'int', nullable: true })
  position?: number;

  @Column({ length: 50, nullable: true, comment: 'e.g. Group A, Group B' })
  group?: string;

  @UpdateDateColumn()
  updatedAt!: Date;
}
