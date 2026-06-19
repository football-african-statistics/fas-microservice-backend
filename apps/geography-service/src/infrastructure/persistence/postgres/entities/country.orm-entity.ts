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
import { ContinentOrmEntity } from './continent.orm-entity';

@Entity('countries')
export class CountryOrmEntity {
  @PrimaryGeneratedColumn('uuid')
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
  @JoinColumn({ name: 'continentId' })
  continent!: ContinentOrmEntity;

  @Column({ nullable: true })
  continentId?: string;

  @CreateDateColumn({ type: 'timestamptz' })
  createdAt!: Date;

  @UpdateDateColumn({ type: 'timestamptz' })
  updatedAt!: Date;

  @BeforeInsert()
  @BeforeUpdate()
  generateSlug() {
    this.flagUrl = `https://flagcdn.com/w320/${this.isoCode.toLocaleLowerCase()}.webp`;
  }
}
