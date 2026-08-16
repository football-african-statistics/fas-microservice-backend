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
    const backend = this.config.get('MINERU_BACKEND', 'pipeline');

    const form = new FormData();
    form.append('files', fileBuffer, { filename, contentType });
    form.append('backend', backend);
    form.append('return_md', 'true');

    // For hybrid backend, use high effort for better accuracy
    if (backend.startsWith('hybrid')) {
      form.append('effort', 'high');
    }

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

    this.logger.log(
      `Task status response for ${taskId}: ${JSON.stringify(data).substring(0, 500)}`,
    );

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

    this.logger.log(`Task result raw keys: ${JSON.stringify(Object.keys(data))}`);
    this.logger.log(
      `Task result raw (first 1000 chars): ${JSON.stringify(data).substring(0, 1000)}`,
    );

    const results = data.results || {};
    const resultKeys = Object.keys(results);
    this.logger.log(`Result file keys: ${JSON.stringify(resultKeys)}`);

    const firstFile = Object.values(results)[0] as any;
    this.logger.log(
      `First file keys: ${firstFile ? JSON.stringify(Object.keys(firstFile)) : 'null'}`,
    );

    const markdownContent = firstFile?.md_content || '';
    this.logger.log(
      `Markdown content length: ${markdownContent.length}, first 500 chars: ${markdownContent.substring(0, 500)}`,
    );

    return {
      taskId,
      status: 'completed',
      markdownContent,
    };
  }
}
