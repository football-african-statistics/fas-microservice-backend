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
import type { Relation } from 'typeorm';
import slugify from 'slugify';
import type { TeamOrmEntity } from './team.orm-entity';

/**
 * Football academy / youth development institution.
 *
 * An academy is not a club: it can exist without a senior team, and when it
 * has one the relationship is explicit through `seniorTeamId`. This prevents
 * mixing an academy's name with a club from another city or country.
 */
@Entity('academies')
export class AcademyOrmEntity {
  @PrimaryGeneratedColumn('uuid', { name: 'academy_id' })
  id!: string;

  @Column({ length: 150 })
  name!: string;

  @Column({ length: 2, name: 'country_code' })
  countryCode!: string;

  @Column({ name: 'federation_id', nullable: true })
  federationId?: string;

  @Column({ length: 120, nullable: true })
  city?: string;

  @Column({ type: 'int', nullable: true })
  founded?: number;

  @Column({ length: 150, nullable: true })
  founder?: string;

  @Column({ length: 255, nullable: true })
  website?: string;

  @Column({ length: 20, default: 'UNKNOWN' })
  gender!: string;

  @Column({ name: 'age_groups', type: 'int', array: true, default: () => "'{}'" })
  ageGroups!: number[];

  @Column({ type: 'text', nullable: true })
  description?: string;

  @Column({ name: 'logo_url', length: 255, nullable: true })
  logoUrl?: string;

  @ManyToOne('TeamOrmEntity', { nullable: true })
  @JoinColumn({ name: 'senior_team_id' })
  seniorTeam?: Relation<TeamOrmEntity>;

  @Column({ name: 'senior_team_id', nullable: true })
  seniorTeamId?: string;

  @Column({ length: 36, nullable: true, name: 'source_document_id' })
  sourceDocumentId?: string;

  @Column({ name: 'user_id', nullable: true })
  userId?: string;

  @Column({ type: 'text' })
  slug!: string;

  @CreateDateColumn()
  createdAt!: Date;

  @UpdateDateColumn()
  updatedAt!: Date;

  @BeforeInsert()
  @BeforeUpdate()
  generateSlug() {
    // Slugs only need to be unique per country; two different national
    // academies may legitimately share the same name.
    this.slug = `${slugify(this.name, { lower: true })}-${(this.countryCode || 'xx').toLowerCase()}`;
  }
}
