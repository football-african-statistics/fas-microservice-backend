import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import axios from 'axios';
import FormData from 'form-data';
import { OcrProvider, OcrResult } from '@domain/ports/ocr-provider.interface';

@Injectable()
export class MineruAdapter implements OcrProvider {
  private readonly logger = new Logger(MineruAdapter.name);
  private readonly baseUrl: string;

  constructor(private readonly config: ConfigService) {
    this.baseUrl = this.config.get('MINERU_URL', 'http://localhost:8000');
  }

  async submitTask(fileBuffer: Buffer, filename: string, contentType: string): Promise<string> {
    // Configurable backend, defaulting to 'pipeline' for full layout/text OCR
    const defaultBackend = this.config.get('MINERU_BACKEND', 'pipeline');
    const backend = defaultBackend;

    const form = new FormData();
    form.append('files', fileBuffer, { filename, contentType });
    form.append('backend', backend);

    this.logger.log(`Submitting to MinerU: ${filename} (${contentType}, backend: ${backend})`);

    const { data } = await axios.post(`${this.baseUrl}/tasks`, form, {
      headers: {
        ...form.getHeaders(),
        'ngrok-skip-browser-warning': 'true',
      },
      timeout: 30000,
    });

    this.logger.log(`MinerU task submitted: ${data.task_id}`);
    return data.task_id;
  }

  async getTaskStatus(taskId: string): Promise<OcrResult> {
    const { data } = await axios.get(`${this.baseUrl}/tasks/${taskId}`, {
      headers: { 'ngrok-skip-browser-warning': 'true' },
      timeout: 10000,
    });

    return {
      taskId: data.task_id,
      status: data.status,
      error: data.error,
    };
  }

  async getTaskResult(taskId: string): Promise<OcrResult> {
    const { data } = await axios.get(`${this.baseUrl}/tasks/${taskId}/result`, {
      headers: { 'ngrok-skip-browser-warning': 'true' },
      timeout: 10000,
    });

    const results = data.results || {};
    const firstFile = Object.values(results)[0] as any;
    const markdownContent = firstFile?.md_content || '';

    return {
      taskId,
      status: 'completed',
      markdownContent,
    };
  }
}
