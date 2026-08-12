import { IngestionUploadInput } from '@interfaces/graphql/inputs/ingestion-upload.input';

export class UploadDocumentCommand {
  constructor(
    public readonly ingestionUploadInput: IngestionUploadInput,
    public readonly userId: string,
  ) {}
}
