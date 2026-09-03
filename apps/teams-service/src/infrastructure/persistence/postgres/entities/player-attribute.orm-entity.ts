import { Entity, Column, PrimaryGeneratedColumn, CreateDateColumn } from 'typeorm';

/**
 * Catalog of player attributes. Reused across categories:
 * TECHNICAL (Passing, Shooting, Pace... with a numeric score),
 * FITNESS / PSYCHE / QUALITY (Energetic, Determination, Discipline... as flags).
 */
@Entity('player_attribute')
export class PlayerAttributeOrmEntity {
  @PrimaryGeneratedColumn('uuid', { name: 'attribute_id' })
  id!: string;

  @Column({ length: 40, unique: true })
  code!: string;

  @Column({ length: 100, name: 'display_name' })
  displayName!: string;

  @Column({
    type: 'enum',
    enum: ['TECHNICAL', 'FITNESS', 'PSYCHE', 'QUALITY'],
    default: 'TECHNICAL',
  })
  category!: string;

  @Column({ default: true, name: 'is_active' })
  isActive!: boolean;

  @CreateDateColumn()
  createdAt!: Date;
}
