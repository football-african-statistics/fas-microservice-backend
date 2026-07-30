import { Entity, Column, PrimaryGeneratedColumn, CreateDateColumn, ManyToOne, JoinColumn } from 'typeorm';
import { StageOrmEntity } from './stage.orm-entity';

@Entity('fixtures')
export class FixtureOrmEntity {
  @PrimaryGeneratedColumn('uuid', { name: 'fixture_id' })
  id!: string;

  @ManyToOne(() => StageOrmEntity)
  @JoinColumn({ name: 'stage_id' })
  stage!: StageOrmEntity;

  @Column({ name: 'stage_id' })
  stageId!: string;

  @Column({ type: 'int', name: 'matchday_number' })
  matchdayNumber!: number;

  @Column({ length: 50, nullable: true, comment: 'e.g. Jornada 1, Matchday 22' })
  label?: string;

  @Column({ type: 'date', name: 'scheduled_date', nullable: true })
  scheduledDate?: Date;

  @CreateDateColumn()
  createdAt!: Date;
}
