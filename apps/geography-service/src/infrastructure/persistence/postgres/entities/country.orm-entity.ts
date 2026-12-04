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
import { ContinentOrmEntity } from './continent.orm-entity';

@Entity('countries')
export class CountryOrmEntity {
  @PrimaryGeneratedColumn('uuid', { name: 'country_id' })
  id!: string;

  @Column()
  name!: string;

  @Column()
  flagUrl!: string;

  @Column({ unique: true })
  isoCode!: string;

  @Column({ default: false })
  cafMember!: boolean;

  @ManyToOne(() => ContinentOrmEntity, (continent) => continent.countries)
  @JoinColumn({ name: 'continent_id' })
  continent!: ContinentOrmEntity;

  @Column({ name: 'continent_id', nullable: true })
  continentId?: string;

  @Column({ type: 'text', nullable: true })
  slug!: string;

  @CreateDateColumn()
  createdAt!: Date;

  @UpdateDateColumn()
  updatedAt!: Date;

  @BeforeInsert()
  @BeforeUpdate()
  generateFlagUrl() {
    this.flagUrl = `https://flagcdn.com/w320/${this.isoCode.toLocaleLowerCase()}.webp`;
  }

  @BeforeInsert()
  @BeforeUpdate()
  generateSlug() {
    this.slug = slugify(this.name, { lower: true });
  }
}
