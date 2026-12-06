import { FascastAssetKind } from '../enums';

export const FASCAST_STORAGE = 'FASCAST_STORAGE';

/** Puerto de almacenamiento (implementado por S3 en infrastructure/adapters). */
export interface FascastStorage {
  /** Genera una URL presigned de subida para el archivo. */
  createUploadUrl(
    kind: FascastAssetKind,
    ownerId: string,
    filename: string,
    contentType: string,
  ): Promise<{ uploadUrl: string; key: string; expiresIn: number }>;

  /** Firma una lectura temporal. Devuelve null si no hay key o falla. */
  sign(key?: string): Promise<string | null>;
}
