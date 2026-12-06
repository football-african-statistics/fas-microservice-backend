import { FascastAssetKind } from '@domain/enums';

export class RequestFascastUploadCommand {
  constructor(
    public readonly kind: FascastAssetKind,
    public readonly ownerId: string,
    public readonly filename: string,
    public readonly contentType: string,
  ) {}
}
