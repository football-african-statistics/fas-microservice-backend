import { Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import axios from 'axios';
import FormData from 'form-data';
import { OcrProvider, OcrResult } from '@domain/ports/ocr-provider.interface';
import {
  MineruConnection,
  mineruConnection,
  parseImageDescriptions,
  toOcrImage,
} from './mineru-utils';
import { MineruLegacyResult, MineruLegacyTask } from './mineru.types';

/**
 * Legacy MinerU API (`mineru-api`): multipart POST /tasks, poll /tasks/{id},
 * fetch /tasks/{id}/result (JSON with md_content + base64 images).
 * Kept for servers that still run the old API (MINERU_API_VERSION=legacy).
 */
export class MineruLegacyAdapter implements OcrProvider {
  private readonly logger = new Logger(MineruLegacyAdapter.name);
  private readonly conn: MineruConnection;
  private readonly backend: string;

  constructor(config: ConfigService) {
    this.conn = mineruConnection(config);
    this.backend = config.get<string>('MINERU_BACKEND', 'pipeline');
  }

  async submitTask(fileBuffer: Buffer, filename: string, contentType: string): Promise<string> {
    const form = new FormData();
    form.append('files', fileBuffer, { filename, contentType });
    form.append('backend', this.backend);
    form.append('return_md', 'true');
    form.append('return_images', 'true');
    // Hybrid backends trade speed for accuracy.
    if (this.backend.startsWith('hybrid')) form.append('effort', 'high');

    this.logger.log(`Submitting to MinerU: ${filename} (${contentType}, backend: ${this.backend})`);
    const { data } = await axios.post<MineruLegacyTask>(`${this.conn.baseUrl}/tasks`, form, {
      headers: { ...form.getHeaders(), ...this.conn.headers },
      timeout: 30000,
    });
    if (!data.task_id) throw new Error('MinerU returned no task id');

    this.logger.log(`MinerU task submitted: ${data.task_id}`);
    return data.task_id;
  }

  async getTaskStatus(taskId: string): Promise<OcrResult> {
    const { data } = await axios.get<MineruLegacyTask>(`${this.conn.baseUrl}/tasks/${taskId}`, {
      headers: this.conn.headers,
      timeout: 10000,
    });
    this.logger.log(`MinerU task ${taskId}: ${data.status}`);
    return { taskId, status: data.status ?? 'pending', error: data.error };
  }

  async getTaskResult(taskId: string): Promise<OcrResult> {
    const { data } = await axios.get<MineruLegacyResult>(
      `${this.conn.baseUrl}/tasks/${taskId}/result`,
      { headers: this.conn.headers, timeout: 30000 },
    );
    const firstFile = Object.values(data.results ?? {})[0];
    const markdownContent = firstFile?.md_content ?? '';
    const descriptions = parseImageDescriptions(markdownContent);

    const images = Object.entries(firstFile?.images ?? {})
      .filter(([, base64]) => typeof base64 === 'string' && base64.length > 0)
      .map(([name, base64]) => toOcrImage(name, base64, descriptions));

    this.logger.log(
      `MinerU result ${taskId}: markdown ${markdownContent.length} chars, ${images.length} images`,
    );
    return { taskId, status: 'completed', markdownContent, images };
  }
}
