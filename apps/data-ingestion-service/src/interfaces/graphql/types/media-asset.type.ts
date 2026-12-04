import { ObjectType, Field, ID, Int } from '@nestjs/graphql';
import {
  MediaAssetStatus,
  MediaAssetKind,
  MediaOwnerType,
  MediaTranscodeStatus,
  AvStatus,
} from '@fas/shared';

/**
 * Representación GraphQL de un asset multimedia.
 *
 * El campo `url` NO se persiste: es una URL firmada de corta duración que el
 * resolver genera por consulta con MediaService.getReadUrl(s3Key). El bucket es
 * privado, por lo que nunca se exponen URLs permanentes.
 */
@ObjectType()
export class MediaAssetType {
  @Field(() => ID)
  id!: string;

  @Field(() => MediaOwnerType, { description: 'Tipo de entidad dueña (referencia opaca)' })
  ownerType!: MediaOwnerType;

  @Field({ description: 'ID de la entidad dueña' })
  ownerId!: string;

  @Field({ description: 'Clave S3 del objeto (bucket privado)' })
  s3Key!: string;

  @Field(() => String, {
    nullable: true,
    description: 'URL firmada de lectura (temporal, generada por consulta). Null si falla.',
  })
  url?: string | null;

  @Field()
  originalFilename!: string;

  @Field()
  contentType!: string;

  @Field(() => MediaAssetKind)
  kind!: MediaAssetKind;

  @Field(() => MediaAssetStatus)
  status!: MediaAssetStatus;

  @Field(() => Int, { nullable: true, description: 'Tamaño en bytes' })
  sizeBytes?: number | null;

  @Field({ nullable: true })
  caption?: string;

  @Field({ nullable: true })
  uploadedBy?: string;

  @Field({ nullable: true })
  reviewedBy?: string;

  @Field({ nullable: true })
  reviewedAt?: Date;

  @Field({ nullable: true })
  reviewNotes?: string;

  // ─── Antivirus (FP-76) ─────────────────────────────────────────
  @Field(() => AvStatus, { description: 'Estado del escaneo antivirus' })
  avStatus!: AvStatus;

  @Field({ nullable: true, description: 'Momento del escaneo antivirus' })
  avScannedAt?: Date;

  @Field({ nullable: true, description: 'Firma detectada si avStatus=INFECTED' })
  avSignature?: string;

  // ─── Video / HLS ───────────────────────────────────────────────
  @Field(() => MediaTranscodeStatus, {
    description: 'Estado de transcodificación HLS (solo relevante para video)',
  })
  transcodeStatus!: MediaTranscodeStatus;

  @Field(() => Int, { nullable: true, description: 'Duración del video en segundos' })
  durationSeconds?: number | null;

  @Field(() => Int, { nullable: true })
  width?: number | null;

  @Field(() => Int, { nullable: true })
  height?: number | null;

  @Field()
  createdAt!: Date;

  @Field()
  updatedAt!: Date;
}
