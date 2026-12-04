import { Entity, Column, PrimaryGeneratedColumn, CreateDateColumn } from 'typeorm';

@Entity('coach_tactical_attribute')
export class CoachTacticalAttributeOrmEntity {
  @PrimaryGeneratedColumn('uuid', { name: 'attribute_id' })
  id!: string;

  @Column({ length: 30, unique: true })
  code!: string;

  @Column({ length: 100, name: 'display_name' })
  displayName!: string;

  @Column({ type: 'text', nullable: true })
  description?: string;

  @Column({ default: true, name: 'is_active' })
  isActive!: boolean;

  @CreateDateColumn()
  createdAt!: Date;
}
