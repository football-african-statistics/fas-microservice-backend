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
import { CityOrmEntity } from './city.orm-entity';

@Entity('stadiums')
export class StadiumOrmEntity {
  @PrimaryGeneratedColumn('uuid', { name: 'stadium_id' })
  id!: string;

  @Column({ length: 150 })
  name!: string;

  @ManyToOne(() => CityOrmEntity)
  @JoinColumn({ name: 'city_id' })
  city!: CityOrmEntity;

  @Column({ name: 'city_id' })
  cityId!: string;

  @Column({ nullable: true })
  capacity?: number;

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
