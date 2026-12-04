import {
  Entity,
  Column,
  PrimaryGeneratedColumn,
  CreateDateColumn,
  OneToMany,
  BeforeInsert,
  BeforeUpdate,
} from 'typeorm';
import slugify from 'slugify';
import { PlayerOrmEntity } from './player.orm-entity';

@Entity('teams')
export class TeamOrmEntity {
  @PrimaryGeneratedColumn('uuid', { name: 'team_id' })
  id!: string;

  @Column({ name: 'federation_id' })
  federationId!: string;

  @Column({
    name: 'user_id',
    nullable: true,
    comment: 'Cognito sub of the account that manages this team (auth-service users.cognitoSub)',
  })
  userId?: string;

  @Column({ length: 100 })
  name!: string;

  /** ISO 3166-1 alpha-2 derivado de los documentos de ingesta del equipo. */
  @Column({ length: 2, nullable: true, name: 'country_code' })
  countryCode?: string;

  @Column({ length: 36, nullable: true, name: 'source_document_id' })
  sourceDocumentId?: string;

  @Column({ length: 255, nullable: true, name: 'logo_url' })
  logoUrl?: string;

  @Column({ default: false, name: 'is_national_team' })
  isNationalTeam!: boolean;

  @Column({
    type: 'int',
    nullable: true,
    name: 'fifa_ranking',
    comment: "National team's FIFA ranking position",
  })
  fifaRanking?: number;

  @Column({
    type: 'enum',
    enum: ['MASCULINE', 'FEMININE', 'MIXED'],
    default: 'MASCULINE',
    name: 'team_gender',
  })
  teamGender!: string;

  @OneToMany(() => PlayerOrmEntity, (player) => player.team)
  players!: PlayerOrmEntity[];

  @Column({ type: 'text', nullable: false })
  slug!: string;

  @CreateDateColumn()
  createdAt!: Date;

  @BeforeInsert()
  @BeforeUpdate()
  generateSlug() {
    this.slug = slugify(this.name, { lower: true });
  }
}
