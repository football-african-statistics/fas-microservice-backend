import { Injectable } from '@nestjs/common';
import { MediaService } from '@fas/shared';
import { FascastAssetKind } from '@domain/enums';
import { FascastStorage } from '@domain/ports/fascast-storage.interface';

/** Adaptador S3 del puerto de almacenamiento de FASCAST. */
@Injectable()
export class S3FascastStorageAdapter implements FascastStorage {
  constructor(private readonly media: MediaService) {}

  async createUploadUrl(
    kind: FascastAssetKind,
    ownerId: string,
    filename: string,
    contentType: string,
  ) {
    const folder = `fascast/${kind.toLowerCase()}/${ownerId}`;
    const expiresIn = 900;
    const { uploadUrl, key } = await this.media.getUploadUrl(
      folder,
      filename,
      contentType,
      expiresIn,
    );
    return { uploadUrl, key, expiresIn };
  }

  sign(key?: string) {
    return key ? this.media.getReadUrl(key).catch(() => null) : Promise.resolve(null);
  }
}
