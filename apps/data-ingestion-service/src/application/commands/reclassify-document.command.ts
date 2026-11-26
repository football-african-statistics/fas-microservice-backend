import { DocumentType } from '@domain/enums';

export class ReclassifyDocumentCommand {
  constructor(
    public readonly documentId: string,
    public readonly documentType: DocumentType,
  ) {}
}
