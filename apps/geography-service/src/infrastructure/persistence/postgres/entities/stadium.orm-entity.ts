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

/**
 * Postgres `numeric` se materializa como `string` en el driver. Este transformer
 * lo convierte a `number` al leer (y deja pasar el number al escribir) para que
 * el campo exponga un Float coherente en GraphQL.
 */
const numericTransformer = {
  to: (value?: number | null) => value,
  from: (value?: string | null) => (value === null || value === undefined ? value : Number(value)),
};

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

  @Column({
    type: 'numeric',
    precision: 9,
    scale: 6,
    nullable: true,
    transformer: numericTransformer,
    comment: 'Latitud en grados decimales (WGS84), rango [-90, 90]',
  })
  latitude?: number;

  @Column({
    type: 'numeric',
    precision: 9,
    scale: 6,
    nullable: true,
    transformer: numericTransformer,
    comment: 'Longitud en grados decimales (WGS84), rango [-180, 180]',
  })
  longitude?: number;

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
