import {
  Entity,
  Column,
  PrimaryGeneratedColumn,
  CreateDateColumn,
  ManyToOne,
  JoinColumn,
  UpdateDateColumn,
} from 'typeorm';
import type { Relation } from 'typeorm';
import type { ConfederationOrmEntity } from './confederation.orm-entity';

@Entity('governance_federation')
export class FederationOrmEntity {
  @PrimaryGeneratedColumn('uuid', { name: 'federation_id' })
  id!: string;

  @Column({ length: 120 })
  name!: string;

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

  @CreateDateColumn()
  createdAt!: Date;

  @UpdateDateColumn()
  updatedAt!: Date;
}
