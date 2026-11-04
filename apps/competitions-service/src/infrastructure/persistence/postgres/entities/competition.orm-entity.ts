import {
  Entity,
  Column,
  PrimaryGeneratedColumn,
  CreateDateColumn,
  ManyToOne,
  JoinColumn,
} from 'typeorm';
import { SeasonOrmEntity } from './season.orm-entity';

@Entity('competitions')
export class CompetitionOrmEntity {
  @PrimaryGeneratedColumn('uuid', { name: 'competition_id' })
  id!: string;

  @ManyToOne(() => SeasonOrmEntity)
  @JoinColumn({ name: 'season_id' })
  season!: SeasonOrmEntity;

  @Column({ name: 'season_id' })
  seasonId!: string;

  @Column({ length: 100 })
  name!: string;

  @Column({ length: 30, unique: true })
  code!: string;

  @Column({ length: 20, name: 'competition_type', comment: 'LEAGUE | CUP | HYBRID' })
  competitionType!: string;

  @Column({
    type: 'int',
    name: 'division_level',
    default: 1,
    comment: 'Tier: 1 = top division, 2 = second, ...',
  })
  divisionLevel!: number;

  // Longitud 3 a propósito: NO volver a 2. TypeORM synchronize recrea la
  // columna (DROP + ADD) al cambiar la longitud y se pierden los datos.
  @Column({
    length: 3,
    name: 'country_code',
    nullable: true,
    comment:
      'ISO 3166-1 alpha-2 (e.g. NG), same as geography countries.isoCode; null for international',
  })
  countryCode?: string;

  @Column({ name: 'federation_id', nullable: true })
  federationId?: string;

  @Column({ length: 20, default: 'MASCULINE', name: 'gender' })
  gender!: string;

  @Column({ default: true, name: 'is_active' })
  isActive!: boolean;

  @Column({ length: 255, nullable: true, name: 'logo_url' })
  logoUrl?: string;

  @CreateDateColumn()
  createdAt!: Date;
}
