import {
  Entity,
  Column,
  PrimaryGeneratedColumn,
  CreateDateColumn,
  ManyToOne,
  JoinColumn,
} from 'typeorm';
import { CompetitionOrmEntity } from './competition.orm-entity';

@Entity('stages')
export class StageOrmEntity {
  @PrimaryGeneratedColumn('uuid', { name: 'stage_id' })
  id!: string;

  @ManyToOne(() => CompetitionOrmEntity)
  @JoinColumn({ name: 'competition_id' })
  competition!: CompetitionOrmEntity;

  @Column({ name: 'competition_id' })
  competitionId!: string;

  @Column({ length: 100 })
  name!: string;

  @Column({ length: 20, name: 'stage_type', comment: 'ROUND_ROBIN | KNOCKOUT | GROUP' })
  stageType!: string;

  @Column({ type: 'int', name: 'sort_order', default: 1 })
  sortOrder!: number;

  @Column({
    type: 'int',
    name: 'promotion_spots',
    default: 0,
    comment: 'Top N positions that get promoted',
  })
  promotionSpots!: number;

  @Column({
    type: 'int',
    name: 'relegation_spots',
    default: 0,
    comment: 'Bottom N positions that get relegated',
  })
  relegationSpots!: number;

  @Column({ default: true, name: 'is_active' })
  isActive!: boolean;

  @CreateDateColumn()
  createdAt!: Date;
}
