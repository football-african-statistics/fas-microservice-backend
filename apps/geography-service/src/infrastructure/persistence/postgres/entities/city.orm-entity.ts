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
import { CountryOrmEntity } from './country.orm-entity';

@Entity('cities')
export class CityOrmEntity {
  @PrimaryGeneratedColumn('uuid', { name: 'city_id' })
  id!: string;

  @Column({ length: 100 })
  name!: string;

  @ManyToOne(() => CountryOrmEntity)
  @JoinColumn({ name: 'country_id' })
  country!: CountryOrmEntity;

  @Column({ name: 'country_id' })
  countryId!: string;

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
