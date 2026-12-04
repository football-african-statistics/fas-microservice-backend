import {
  Entity,
  Column,
  PrimaryGeneratedColumn,
  CreateDateColumn,
  OneToMany,
  UpdateDateColumn,
  BeforeInsert,
  BeforeUpdate,
} from 'typeorm';
import slugify from 'slugify';
import { FederationOrmEntity } from './federation.orm-entity';
import { AssociationOrmEntity } from './association.orm.entity';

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

  @OneToMany(() => AssociationOrmEntity, (association) => association.confederation)
  associations!: AssociationOrmEntity[];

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
