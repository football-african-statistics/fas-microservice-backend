import {
  Entity,
  Column,
  PrimaryGeneratedColumn,
  CreateDateColumn,
  UpdateDateColumn,
  Index,
} from 'typeorm';
import { MediaAssetStatus, MediaAssetKind, MediaOwnerType } from '@fas/shared';

/**
 * Asset multimedia (imagen/video/documento) asociado a CUALQUIER entidad del
 * sistema mediante una referencia polimórfica OPACA (ownerType, ownerId).
 *
 * Diseño polimórfico a propósito: este dominio vive en data-ingestion-service
 * pero las entidades dueñas (player, team, news, ...) viven en otros servicios
 * con sus propias bases de datos. Por eso NO hay clave foránea: se guardan
 * ownerType + ownerId como texto. Esto permite mover el dominio a un
 * media-service dedicado en el futuro sin migrar datos.
 *
 * Buenas prácticas del repo: se persiste SIEMPRE el S3 key (bucket privado),
 * nunca una URL. La URL firmada se genera por consulta (getReadUrl).
 */
@Entity('media_assets')
@Index(['ownerType', 'ownerId'])
export class MediaAssetOrmEntity {
  @PrimaryGeneratedColumn('uuid', { name: 'media_asset_id' })
  id!: string;

  @Column({ type: 'enum', enum: MediaOwnerType, name: 'owner_type' })
  ownerType!: MediaOwnerType;

  @Column({
    name: 'owner_id',
    comment: 'ID opaco de la entidad dueña (sin FK: vive en otro servicio)',
  })
  ownerId!: string;

  @Column({ length: 500, name: 's3_key', comment: 'Clave S3 del objeto (bucket privado)' })
  s3Key!: string;

  @Column({ length: 255, name: 'original_filename' })
  originalFilename!: string;

  @Column({ length: 100, name: 'content_type' })
  contentType!: string;

  @Column({ type: 'enum', enum: MediaAssetKind, default: MediaAssetKind.OTHER })
  kind!: MediaAssetKind;

  @Column({ type: 'enum', enum: MediaAssetStatus, default: MediaAssetStatus.PENDING })
  status!: MediaAssetStatus;

  @Column({ type: 'bigint', name: 'size_bytes', nullable: true })
  sizeBytes?: number;

  @Column({ length: 255, nullable: true, comment: 'Texto alternativo / descripción' })
  caption?: string;

  @Column({ name: 'uploaded_by', nullable: true, comment: 'Email o userId del que subió' })
  uploadedBy?: string;

  @Column({ name: 'reviewed_by', nullable: true, comment: 'Email del moderador (FP-64)' })
  reviewedBy?: string;

  @Column({ type: 'timestamptz', name: 'reviewed_at', nullable: true })
  reviewedAt?: Date;

  @Column({ type: 'text', name: 'review_notes', nullable: true })
  reviewNotes?: string;

  @CreateDateColumn()
  createdAt!: Date;

  @UpdateDateColumn()
  updatedAt!: Date;
}
