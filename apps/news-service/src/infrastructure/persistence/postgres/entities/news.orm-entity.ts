import {
  Entity,
  Column,
  PrimaryGeneratedColumn,
  CreateDateColumn,
  UpdateDateColumn,
  Index,
  BeforeInsert,
  BeforeUpdate,
} from 'typeorm';
import slugify from 'slugify';

/**
 * A news article (noticia). Articles are classified into one of the site
 * sections shown as tabs in the web app (TRANSFER_ZONE, CUP, STATISTICS,
 * NATIONAL_TEAM, RESULTS, CAF, GENERAL) and move through a simple publication
 * lifecycle: DRAFT → PUBLISHED → ARCHIVED.
 *
 * An article may optionally reference another platform entity (a player, team,
 * match or competition) via relatedEntityType + relatedEntityId. These are
 * cross-service UUIDs, resolved by the frontend — the same loose-reference
 * pattern used elsewhere (e.g. match lineups referencing players). This also
 * enables phase-2 auto-generation of news from domain events.
 *
 * authorUserId is the Cognito sub of the editor who created the article.
 */
@Entity('news')
export class NewsOrmEntity {
  @PrimaryGeneratedColumn('uuid', { name: 'news_id' })
  id!: string;

  @Column({ length: 200 })
  title!: string;

  @Column({ type: 'text', nullable: true })
  slug!: string;

  @Column({ length: 500, nullable: true, comment: 'Short teaser shown in listings' })
  summary?: string;

  @Column({ type: 'text', comment: 'Full article body (HTML/markdown)' })
  body!: string;

  @Column({ length: 500, nullable: true, name: 'cover_image_url' })
  coverImageUrl?: string;

  @Index('idx_news_category')
  @Column({
    type: 'enum',
    enum: ['TRANSFER_ZONE', 'CUP', 'STATISTICS', 'NATIONAL_TEAM', 'RESULTS', 'CAF', 'GENERAL'],
    default: 'GENERAL',
    comment: 'Site section tab the article belongs to',
  })
  category!: string;

  @Index('idx_news_status')
  @Column({
    type: 'enum',
    enum: ['DRAFT', 'PUBLISHED', 'ARCHIVED'],
    default: 'DRAFT',
    comment: 'Publication lifecycle state',
  })
  status!: string;

  @Column({
    length: 20,
    name: 'related_entity_type',
    nullable: true,
    comment: 'PLAYER | TEAM | MATCH | COMPETITION — the kind of entity this news links to',
  })
  relatedEntityType?: string;

  @Column({
    name: 'related_entity_id',
    nullable: true,
    comment: 'Cross-service UUID of the related entity (resolved by the frontend)',
  })
  relatedEntityId?: string;

  @Column({
    name: 'author_user_id',
    nullable: true,
    comment: 'Cognito sub of the editor who authored the article',
  })
  authorUserId?: string;

  @Column({
    type: 'timestamptz',
    name: 'published_at',
    nullable: true,
    comment: 'When the article was published (null while DRAFT)',
  })
  publishedAt?: Date;

  @CreateDateColumn({ name: 'created_at' })
  createdAt!: Date;

  @UpdateDateColumn({ name: 'updated_at' })
  updatedAt!: Date;

  @BeforeInsert()
  @BeforeUpdate()
  generateSlug() {
    if (this.title) {
      this.slug = slugify(this.title, { lower: true, strict: true });
    }
  }
}
