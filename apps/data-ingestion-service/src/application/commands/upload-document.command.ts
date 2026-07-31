export class UploadDocumentCommand {
  constructor(
    public readonly documentType: string,
    public readonly filename: string,
    public readonly contentType: string,
    public readonly uploadedBy?: string,
  ) {}
}
