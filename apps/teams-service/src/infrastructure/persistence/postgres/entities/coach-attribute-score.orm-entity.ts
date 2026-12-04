import {
  Entity,
  Column,
  PrimaryGeneratedColumn,
  CreateDateColumn,
  ManyToOne,
  JoinColumn,
} from 'typeorm';
import type { Relation } from 'typeorm';
import type { CoachOrmEntity } from './coach.orm-entity';
import { CoachTacticalAttributeOrmEntity } from './coach-tactical-attribute.orm-entity';

@Entity('coach_attribute_score')
export class CoachAttributeScoreOrmEntity {
  @PrimaryGeneratedColumn('uuid', { name: 'score_id' })
  id!: string;

  @ManyToOne('CoachOrmEntity', { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'coach_id' })
  coach!: Relation<CoachOrmEntity>;

  @Column({ name: 'coach_id' })
  coachId!: string;

  @ManyToOne(() => CoachTacticalAttributeOrmEntity, { onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'attribute_id' })
  attribute!: CoachTacticalAttributeOrmEntity;

  @Column({ name: 'attribute_id' })
  attributeId!: string;

  @Column({ name: 'score_value' })
  scoreValue!: number;

  @Column({ type: 'date', default: () => 'CURRENT_DATE', name: 'evaluation_date' })
  evaluationDate!: Date;

  @Column({ default: true, name: 'is_current' })
  isCurrent!: boolean;

  @CreateDateColumn()
  createdAt!: Date;
}
