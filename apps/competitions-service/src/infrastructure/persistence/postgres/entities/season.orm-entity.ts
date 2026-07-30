import { Entity, Column, PrimaryGeneratedColumn, CreateDateColumn } from 'typeorm';

@Entity('seasons')
export class SeasonOrmEntity {
  @PrimaryGeneratedColumn('uuid', { name: 'season_id' })
  id!: string;

  @Column({ length: 20, unique: true })
  code!: string;

  @Column({ length: 50 })
  name!: string;

  @Column({ type: 'date', name: 'start_date' })
  startDate!: Date;

  @Column({ type: 'date', name: 'end_date' })
  endDate!: Date;

  @Column({ default: true, name: 'is_active' })
  isActive!: boolean;

  @CreateDateColumn()
  createdAt!: Date;
}
