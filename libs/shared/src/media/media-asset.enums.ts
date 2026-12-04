import { registerEnumType } from '@nestjs/graphql';

/**
 * Moderation status of a media asset (FP-64). Single responsibility: human
 * moderation lifecycle only. The antivirus verdict lives in its own `avStatus`
 * field (see AvStatus) and transcoding in `transcodeStatus` (MediaTranscodeStatus);
 * those dimensions are orthogonal and must not be conflated here.
 * PENDING  → registrado, pendiente de moderación.
 * APPROVED → moderación manual aprobada.
 * REJECTED → moderación manual rechazada.
 */
export enum MediaAssetStatus {
  PENDING = 'PENDING',
  APPROVED = 'APPROVED',
  REJECTED = 'REJECTED',
}

registerEnumType(MediaAssetStatus, {
  name: 'MediaAssetStatus',
  description: 'Estado de moderación de un asset multimedia',
});

/**
 * Estado de transcodificación a HLS de un asset de video.
 * NONE        → no aplica (imágenes/documentos) o aún no se solicitó.
 * UPLOADED    → el MP4 crudo está en S3, pendiente de transcodificar.
 * TRANSCODING → hay un job de MediaConvert en curso.
 * READY       → el HLS (.m3u8 + segmentos) está listo para reproducir.
 * FAILED      → el job de transcodificación falló.
 */
export enum MediaTranscodeStatus {
  NONE = 'NONE',
  UPLOADED = 'UPLOADED',
  TRANSCODING = 'TRANSCODING',
  READY = 'READY',
  FAILED = 'FAILED',
}

registerEnumType(MediaTranscodeStatus, {
  name: 'MediaTranscodeStatus',
  description: 'Estado de transcodificación HLS de un asset de video',
});

/**
 * Resultado del escaneo antivirus (ClamAV, Lambda disparada por S3 — FP-76).
 * Es independiente del estado de moderación: un asset debe ser CLEAN antes de
 * transcodificarse/moderarse/publicarse.
 * PENDING  → subido, aún sin escanear (la Lambda todavía no puso la tag).
 * CLEAN    → escaneo OK (tag av-status=CLEAN en S3).
 * INFECTED → amenaza detectada; el objeto fue movido a cuarentena.
 * ERROR    → el escaneo no pudo completarse; no publicar hasta reintentar.
 */
export enum AvStatus {
  PENDING = 'PENDING',
  CLEAN = 'CLEAN',
  INFECTED = 'INFECTED',
  ERROR = 'ERROR',
}

registerEnumType(AvStatus, {
  name: 'AvStatus',
  description: 'Estado del escaneo antivirus de un asset multimedia',
});

/**
 * Naturaleza del archivo. Se deriva del content-type en el momento del registro,
 * pero se persiste para poder filtrar/consultar sin reparsear el MIME.
 */
export enum MediaAssetKind {
  IMAGE = 'IMAGE',
  VIDEO = 'VIDEO',
  DOCUMENT = 'DOCUMENT',
  OTHER = 'OTHER',
}

registerEnumType(MediaAssetKind, {
  name: 'MediaAssetKind',
  description: 'Tipo de contenido del asset multimedia',
});

/**
 * Tipo de entidad propietaria del asset. Es una referencia OPACA (no FK): el
 * dominio MediaAsset es polimórfico y vive en un servicio distinto al de la
 * entidad dueña, por lo que guardamos (ownerType, ownerId) como texto y nunca
 * una clave foránea. Esto permite migrar el dominio a un media-service dedicado
 * sin cambiar el modelo de datos.
 */
export enum MediaOwnerType {
  PLAYER = 'PLAYER',
  TEAM = 'TEAM',
  COACH = 'COACH',
  REFEREE = 'REFEREE',
  NEWS = 'NEWS',
  COMPETITION = 'COMPETITION',
  FEDERATION = 'FEDERATION',
  STADIUM = 'STADIUM',
  ACADEMY = 'ACADEMY',
  AGENT = 'AGENT',
  MATCH = 'MATCH',
  MATCH_EVENT = 'MATCH_EVENT',
}

registerEnumType(MediaOwnerType, {
  name: 'MediaOwnerType',
  description: 'Tipo de entidad propietaria de un asset multimedia (referencia opaca, sin FK)',
});

/**
 * Deriva el MediaAssetKind a partir de un MIME type.
 * Centralizado aquí para que el dominio y cualquier futuro consumidor lo compartan.
 */
export function kindFromContentType(contentType: string | undefined | null): MediaAssetKind {
  const ct = (contentType ?? '').toLowerCase();
  if (ct.startsWith('image/')) return MediaAssetKind.IMAGE;
  if (ct.startsWith('video/')) return MediaAssetKind.VIDEO;
  if (
    ct === 'application/pdf' ||
    ct.startsWith('application/vnd.') ||
    ct === 'application/msword' ||
    ct.startsWith('text/')
  ) {
    return MediaAssetKind.DOCUMENT;
  }
  return MediaAssetKind.OTHER;
}
