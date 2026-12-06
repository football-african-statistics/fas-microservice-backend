import {
  Entity,
  Column,
  PrimaryGeneratedColumn,
  CreateDateColumn,
  UpdateDateColumn,
  Index,
  ManyToOne,
  JoinColumn,
} from 'typeorm';
import {
  FascastEpisodeCategory,
  FascastEpisodeFormat,
  FascastLanguage,
  FascastRelatedEntityType,
  FascastStatus,
} from '@domain/enums';
import { FascastPodcastOrmEntity } from './fascast-podcast.orm-entity';

/**
 * Episodio de un pódcast. El audio y el vídeo son opcionales por separado,
 * pero un episodio publicado debe tener al menos uno.
 *
 * Los ficheros viven en S3 privado; se guardan las KEYS (nunca una URL) y el
 * resolver genera URLs firmadas por consulta, como en el resto de la
 * plataforma (media_assets).
 */
@Entity('fascast_episodes')
@Index(['podcastId', 'number'], { unique: true })
export class FascastEpisodeOrmEntity {
  @PrimaryGeneratedColumn('uuid', { name: 'episode_id' })
  id!: string;

  @Index('idx_fascast_episodes_podcast')
  @Column({ name: 'podcast_id' })
  podcastId!: string;

  @ManyToOne(() => FascastPodcastOrmEntity, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'podcast_id' })
  podcast?: FascastPodcastOrmEntity;

  @Column({ type: 'int', comment: 'Número de episodio dentro del pódcast' })
  number!: number;

  @Column({ length: 200 })
  title!: string;

  @Column({ type: 'text', nullable: true })
  description?: string;

  @Column({ type: 'enum', enum: FascastEpisodeFormat, default: FascastEpisodeFormat.NEWS_ROUNDUP })
  format!: FascastEpisodeFormat;

  @Index('idx_fascast_episodes_category')
  @Column({
    type: 'enum',
    enum: FascastEpisodeCategory,
    default: FascastEpisodeCategory.GENERAL,
  })
  category!: FascastEpisodeCategory;

  @Column({ type: 'enum', enum: FascastLanguage, default: FascastLanguage.ES })
  language!: FascastLanguage;

  @Column({ type: 'date', name: 'recorded_on', nullable: true })
  recordedOn?: string;

  @Index('idx_fascast_episodes_season')
  @Column({ length: 9, comment: 'Temporada de fútbol agosto-julio, p. ej. 2025-26' })
  season!: string;

  @Column({ type: 'int', name: 'duration_seconds', nullable: true })
  durationSeconds?: number;

  @Index('idx_fascast_episodes_status')
  @Column({ type: 'enum', enum: FascastStatus, default: FascastStatus.DRAFT })
  status!: FascastStatus;

  @Column({ length: 500, name: 'audio_key', nullable: true })
  audioKey?: string;

  @Column({ length: 100, name: 'audio_content_type', nullable: true })
  audioContentType?: string;

  @Column({ length: 500, name: 'video_key', nullable: true })
  videoKey?: string;

  @Column({ length: 100, name: 'video_content_type', nullable: true })
  videoContentType?: string;

  @Column({ length: 500, name: 'cover_key', nullable: true })
  coverKey?: string;

  @Column({
    type: 'enum',
    enum: FascastRelatedEntityType,
    name: 'related_entity_type',
    nullable: true,
  })
  relatedEntityType?: FascastRelatedEntityType;

  @Column({ name: 'related_entity_id', nullable: true })
  relatedEntityId?: string;

  @Column({ name: 'author_user_id', nullable: true, comment: 'Cognito sub del editor' })
  authorUserId?: string;

  @Index('idx_fascast_episodes_published_at')
  @Column({ type: 'timestamptz', name: 'published_at', nullable: true })
  publishedAt?: Date;

  @CreateDateColumn({ name: 'created_at' })
  createdAt!: Date;

  @UpdateDateColumn({ name: 'updated_at' })
  updatedAt!: Date;
}
