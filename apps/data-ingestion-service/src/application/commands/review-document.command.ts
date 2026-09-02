export class ReviewDocumentCommand {
  constructor(
    public readonly documentId: string,
    public readonly decision: 'APPROVED' | 'REJECTED',
    public readonly reviewedBy: string,
    public readonly notes?: string,
    public readonly correctedData?: Record<string, any>,
    public readonly resolvedReferences?: Record<string, string>,
  ) {}
}
