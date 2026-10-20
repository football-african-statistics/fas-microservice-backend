import { MediaAssetStatus } from '@fas/shared';

export class ModerateMediaAssetCommand {
  constructor(
    public readonly id: string,
    public readonly decision: MediaAssetStatus.APPROVED | MediaAssetStatus.REJECTED,
    public readonly reviewedBy?: string,
    public readonly reason?: string,
  ) {}
}
