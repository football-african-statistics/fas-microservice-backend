/**
 * Parseo y validación del JPEG recortado que el front envía en
 * `correctedData.profileImageCrop` al aprobar un PLAYER_CV.
 *
 * Es un data URL (`data:image/jpeg;base64,…`) generado por el canvas del
 * recortador. Se valida el MIME, el tamaño y los magic bytes antes de subirlo
 * a S3 para no persistir contenido arbitrario.
 */

export interface ProfileImageCrop {
  buffer: Buffer;
  contentType: string;
}

const DATA_URL_RE = /^data:image\/(jpeg|jpg|png|webp);base64,([A-Za-z0-9+/=\r\n]+)$/i;
const MAX_BYTES = 4 * 1024 * 1024; // 4 MB (un avatar 512x512 JPEG suele ser <150 KB)

/**
 * Devuelve el buffer y el MIME, o `null` si el valor no es una imagen válida.
 */
export function parseProfileImageCrop(value: unknown): ProfileImageCrop | null {
  if (typeof value !== 'string' || !value.startsWith('data:image/')) return null;
  // El base64 ocupa ~4/3 del binario; cortamos antes por si viene algo enorme.
  if (value.length > MAX_BYTES * 2) return null;

  const match = DATA_URL_RE.exec(value);
  if (!match) return null;

  const subtype = match[1].toLowerCase() === 'jpg' ? 'jpeg' : match[1].toLowerCase();
  let buffer: Buffer;
  try {
    buffer = Buffer.from(match[2], 'base64');
  } catch {
    return null;
  }
  if (!buffer.length || buffer.length > MAX_BYTES) return null;

  // Magic bytes: rechazamos data URLs bien formados pero con otro contenido.
  if (subtype === 'jpeg' && !(buffer[0] === 0xff && buffer[1] === 0xd8)) return null;
  if (subtype === 'png' && !(buffer[0] === 0x89 && buffer[1] === 0x50)) return null;
  if (subtype === 'webp' && buffer.toString('ascii', 0, 4) !== 'RIFF') return null;

  return { buffer, contentType: `image/${subtype}` };
}
