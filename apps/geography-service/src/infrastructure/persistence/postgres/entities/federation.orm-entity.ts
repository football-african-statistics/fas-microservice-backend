import {
  Entity,
  Column,
  PrimaryGeneratedColumn,
  CreateDateColumn,
  ManyToOne,
  JoinColumn,
  UpdateDateColumn,
  BeforeInsert,
  BeforeUpdate,
} from 'typeorm';
import slugify from 'slugify';
import type { Relation } from 'typeorm';
import type { ConfederationOrmEntity } from './confederation.orm-entity';
import type { AssociationOrmEntity } from './association.orm.entity';

@Entity('governance_federation')
export class FederationOrmEntity {
  @PrimaryGeneratedColumn('uuid', { name: 'federation_id' })
  id!: string;

  @Column({ length: 120 })
  name!: string;

  @Column({ length: 15, unique: true })
  code!: string;

  @Column({ length: 3, unique: true, name: 'country_code' })
  countryCode!: string;

  @ManyToOne('ConfederationOrmEntity', 'federations', {
    onDelete: 'RESTRICT',
    onUpdate: 'CASCADE',
  })
  @JoinColumn({ name: 'confederation_id' })
  confederation!: Relation<ConfederationOrmEntity>;

  @Column({ name: 'confederation_id' })
  confederationId!: string;

  @ManyToOne('AssociationOrmEntity', {
    onDelete: 'RESTRICT',
    onUpdate: 'CASCADE',
  })
  @JoinColumn({ name: 'association_id' })
  association!: Relation<AssociationOrmEntity>;

  @Column({ name: 'association_id' })
  associationId!: string;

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
