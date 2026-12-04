import { CreateMediaAssetInput } from '@interfaces/graphql/inputs/create-media-asset.input';

export class CreateMediaAssetCommand {
  constructor(
    public readonly input: CreateMediaAssetInput,
    public readonly uploadedBy?: string,
  ) {}
}
