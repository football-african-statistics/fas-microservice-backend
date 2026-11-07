import {
  Entity,
  Column,
  PrimaryGeneratedColumn,
  CreateDateColumn,
  UpdateDateColumn,
  Index,
} from 'typeorm';
import {
  MediaAssetStatus,
  MediaAssetKind,
  MediaOwnerType,
  MediaTranscodeStatus,
  AvStatus,
} from '@fas/shared';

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

  @Column({
    name: 'uploaded_by',
    nullable: true,
    comment: 'ID del usuario que subió (Cognito sub, sin FK: vive en auth-service)',
  })
  uploadedBy?: string;

  @Column({
    name: 'reviewed_by',
    nullable: true,
    comment: 'ID del moderador (Cognito sub, sin FK: vive en auth-service) (FP-64)',
  })
  reviewedBy?: string;

  @Column({ type: 'timestamptz', name: 'reviewed_at', nullable: true })
  reviewedAt?: Date;

  @Column({ type: 'text', name: 'review_notes', nullable: true })
  reviewNotes?: string;

  // ─── Video / HLS ───────────────────────────────────────────────────────────
  // Para assets de video. Los MP4 crudos se transcodifican a HLS con
  // MediaConvert y se sirven segmentados y protegidos por CloudFront signed
  // cookies. Nunca se expone el MP4 original para reproducción.

  @Column({
    type: 'enum',
    enum: MediaTranscodeStatus,
    default: MediaTranscodeStatus.NONE,
    name: 'transcode_status',
  })
  transcodeStatus!: MediaTranscodeStatus;

  @Column({
    length: 500,
    name: 'playback_key',
    nullable: true,
    comment: 'Clave S3 del manifest HLS (.m3u8) una vez transcodificado',
  })
  playbackKey?: string;

  @Column({
    length: 500,
    name: 'playback_prefix',
    nullable: true,
    comment:
      'Prefijo S3/CDN que agrupa el manifest y todos los segmentos (para firmar por prefijo)',
  })
  playbackPrefix?: string;

  @Column({
    name: 'transcode_job_id',
    nullable: true,
    comment: 'ID del job de AWS MediaConvert',
  })
  transcodeJobId?: string;

  // ─── Antivirus (FP-76) ───────────────────────────────────────────────────
  // Escaneo con ClamAV por una Lambda disparada al subir el objeto a S3. El
  // backend lee la tag `av-status` del objeto (vía poller) y la refleja aquí.
  // Un asset solo debe transcodificarse / moderarse / publicarse cuando es CLEAN.

  @Column({
    type: 'enum',
    enum: AvStatus,
    default: AvStatus.PENDING,
    name: 'av_status',
  })
  avStatus!: AvStatus;

  @Column({ type: 'timestamptz', name: 'av_scanned_at', nullable: true })
  avScannedAt?: Date;

  @Column({
    length: 255,
    name: 'av_signature',
    nullable: true,
    comment: 'Firma detectada por ClamAV cuando avStatus=INFECTED',
  })
  avSignature?: string;

  @Column({ type: 'int', name: 'duration_seconds', nullable: true })
  durationSeconds?: number;

  @Column({ type: 'int', nullable: true })
  width?: number;

  @Column({ type: 'int', nullable: true })
  height?: number;

  @CreateDateColumn()
  createdAt!: Date;

  @UpdateDateColumn()
  updatedAt!: Date;
}
