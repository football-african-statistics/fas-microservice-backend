export interface OcrResult {
  taskId: string;
  status: 'pending' | 'processing' | 'completed' | 'failed';
  markdownContent?: string;
  error?: string;
}

export interface OcrProvider {
  submitTask(fileBuffer: Buffer, filename: string, contentType: string): Promise<string>;
  getTaskStatus(taskId: string): Promise<OcrResult>;
  getTaskResult(taskId: string): Promise<OcrResult>;
}

export const OCR_PROVIDER = 'OCR_PROVIDER';
