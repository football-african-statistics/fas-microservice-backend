import {
  Entity,
  Column,
  PrimaryGeneratedColumn,
  CreateDateColumn,
  UpdateDateColumn,
  ManyToOne,
  JoinColumn,
  Index,
} from 'typeorm';
import type { Relation } from 'typeorm';
import type { CountryOrmEntity } from './country.orm-entity';

@Entity('featured_countries')
@Index('UQ_featured_country_country', ['countryId'], { unique: true })
export class FeaturedCountryOrmEntity {
  @PrimaryGeneratedColumn('uuid', { name: 'featured_country_id' })
  id!: string;

  @ManyToOne('CountryOrmEntity', { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'country_id' })
  country!: Relation<CountryOrmEntity>;

  @Column({ name: 'country_id' })
  countryId!: string;

  @Column({ length: 255, nullable: true, name: 'featured_reason' })
  featuredReason?: string;

  @Column({ type: 'int', default: 0, name: 'display_order' })
  displayOrder!: number;

  @Column({ default: true, name: 'is_active' })
  isActive!: boolean;

  @CreateDateColumn()
  createdAt!: Date;

  @UpdateDateColumn()
  updatedAt!: Date;
}
