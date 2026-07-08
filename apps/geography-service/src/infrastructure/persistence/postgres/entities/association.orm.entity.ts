import {
  Entity,
  Column,
  PrimaryGeneratedColumn,
  CreateDateColumn,
  UpdateDateColumn,
  ManyToOne,
  JoinColumn,
  BeforeInsert,
  BeforeUpdate,
} from 'typeorm';
import slugify from 'slugify';
import type { Relation } from 'typeorm';
import type { ConfederationOrmEntity } from './confederation.orm-entity';

@Entity('associations')
export class AssociationOrmEntity {
  @PrimaryGeneratedColumn('uuid', { name: 'association_id' })
  id!: string;

  @Column({ length: 120 })
  name!: string;

  @Column({ length: 10, unique: true })
  code!: string;

  @ManyToOne('ConfederationOrmEntity', 'associations', {
    onDelete: 'RESTRICT',
    onUpdate: 'CASCADE',
  })
  @JoinColumn({ name: 'confederation_id' })
  confederation!: Relation<ConfederationOrmEntity>;

  @Column({ name: 'confederation_id' })
  confederationId!: string;

  @Column({ type: 'text', nullable: true })
  slug!: string;

  @CreateDateColumn()
  createdAt!: Date;

  @UpdateDateColumn()
  updatedAt!: Date;

  @BeforeInsert()
  @BeforeUpdate()
  generateSlug() {
    this.slug = slugify(this.name, { lower: true });
  }
}
