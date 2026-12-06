import { BadRequestException } from '@nestjs/common';
import { FascastAssetKind, FascastStatus } from '../enums';

/** Temporada de fútbol agosto-julio: "2025-08-01" → "2025-26". */
export const seasonOf = (iso: string): string => {
  const [y, m] = iso.split('-').map(Number);
  const start = m >= 8 ? y : y - 1;
  return `${start}-${String((start + 1) % 100).padStart(2, '0')}`;
};

const AUDIO_TYPES = new Set([
  'audio/mpeg',
  'audio/mp3',
  'audio/mp4',
  'audio/x-m4a',
  'audio/m4a',
  'audio/aac',
  'audio/ogg',
  'audio/wav',
  'audio/webm',
]);
const VIDEO_TYPES = new Set(['video/mp4', 'video/webm', 'video/quicktime']);
const IMAGE_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp']);

/** Regla de publicación: un episodio publicado necesita audio o vídeo. */
export function assertPublishable(
  status: FascastStatus,
  audioKey?: string,
  videoKey?: string,
): void {
  if (status === FascastStatus.PUBLISHED && !audioKey && !videoKey) {
    throw new BadRequestException(
      'Un episodio publicado necesita audio o vídeo (sube el archivo antes de publicar).',
    );
  }
}

/** Valida el MIME permitido para cada tipo de archivo de FASCAST. */
export function assertAllowedContentType(kind: FascastAssetKind, contentType: string): void {
  const ct = contentType.toLowerCase();
  const valid =
    (kind === FascastAssetKind.AUDIO && AUDIO_TYPES.has(ct)) ||
    (kind === FascastAssetKind.VIDEO && VIDEO_TYPES.has(ct)) ||
    (kind === FascastAssetKind.COVER && IMAGE_TYPES.has(ct));
  if (!valid) {
    throw new BadRequestException(`Content type no permitido para ${kind}: ${contentType}`);
  }
}
