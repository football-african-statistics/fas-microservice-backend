export interface OcrResult {
  taskId: string;
  status: 'pending' | 'processing' | 'completed' | 'failed';
  markdownContent?: string;
  images?: OcrImage[];
  error?: string;
}

export interface OcrImage {
  /** Original filename/path from MinerU (e.g. "images/abc123.jpg") */
  name: string;
  /** Base64-encoded image data */
  data: string;
  /** MIME type (e.g. "image/jpeg", "image/png") */
  contentType: string;
  /** VLM description of the image content (used to filter people vs logos/trophies) */
  description?: string;
}

export interface OcrProvider {
  submitTask(fileBuffer: Buffer, filename: string, contentType: string): Promise<string>;
  getTaskStatus(taskId: string): Promise<OcrResult>;
  getTaskResult(taskId: string): Promise<OcrResult>;
}

export const OCR_PROVIDER = 'OCR_PROVIDER';
export const TEXTRACT_OCR_PROVIDER = 'TEXTRACT_OCR_PROVIDER';
