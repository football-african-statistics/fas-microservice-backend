import {
  Entity,
  Column,
  PrimaryGeneratedColumn,
  CreateDateColumn,
  UpdateDateColumn,
  Index,
} from 'typeorm';
import { FascastLanguage, FascastStatus } from '@domain/enums';

/**
 * Programa (show) de FASCAST. Agrupa episodios por temática general e idioma.
 * En v1 existe un único show principal, pero el modelo permite crear más
 * (p. ej. un FASCAST Femenino o un FASCAST Táctico) sin cambiar el esquema.
 */
@Entity('fascast_podcasts')
export class FascastPodcastOrmEntity {
  @PrimaryGeneratedColumn('uuid', { name: 'podcast_id' })
  id!: string;

  @Column({ length: 200 })
  title!: string;

  @Index('idx_fascast_podcasts_slug', { unique: true })
  @Column({ length: 220 })
  slug!: string;

  @Column({ type: 'text', nullable: true })
  description?: string;

  @Column({ length: 500, nullable: true, name: 'cover_key' })
  coverKey?: string;

  @Column({ type: 'enum', enum: FascastLanguage, default: FascastLanguage.ES })
  language!: FascastLanguage;

  @Index('idx_fascast_podcasts_status')
  @Column({ type: 'enum', enum: FascastStatus, default: FascastStatus.DRAFT })
  status!: FascastStatus;

  @Column({ name: 'author_user_id', nullable: true, comment: 'Cognito sub del editor' })
  authorUserId?: string;

  @Column({ type: 'timestamptz', name: 'published_at', nullable: true })
  publishedAt?: Date;

  @CreateDateColumn({ name: 'created_at' })
  createdAt!: Date;

  @UpdateDateColumn({ name: 'updated_at' })
  updatedAt!: Date;
}
