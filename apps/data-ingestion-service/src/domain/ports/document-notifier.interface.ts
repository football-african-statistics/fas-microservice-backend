export interface DocumentProgressPayload {
  documentId: string;
  documentType: string;
  status: string;
  message?: string;
  error?: string;
  ocrRawText?: string;
  extractedData?: Record<string, any>;
}

export interface DocumentNotifier {
  notifyProgress(payload: DocumentProgressPayload): Promise<void>;
}

export const DOCUMENT_NOTIFIER = 'DOCUMENT_NOTIFIER';
