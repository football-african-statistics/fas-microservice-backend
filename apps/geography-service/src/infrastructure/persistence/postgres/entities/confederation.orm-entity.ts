import {
  Entity,
  Column,
  PrimaryGeneratedColumn,
  CreateDateColumn,
  OneToMany,
  UpdateDateColumn,
} from 'typeorm';
import { FederationOrmEntity } from './federation.orm-entity';

@Entity('governance_confederation')
export class ConfederationOrmEntity {
  @PrimaryGeneratedColumn('uuid', { name: 'confederation_id' })
  id!: string;

  @Column({ length: 100 })
  name!: string;

  @Column({ length: 10, unique: true })
  acronym!: string;

  @OneToMany(() => FederationOrmEntity, (federation) => federation.confederation)
  federations!: FederationOrmEntity[];

  @CreateDateColumn()
  createdAt!: Date;

  @UpdateDateColumn()
  updatedAt!: Date;
}
