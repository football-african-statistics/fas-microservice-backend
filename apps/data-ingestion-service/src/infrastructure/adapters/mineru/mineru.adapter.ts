import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import axios from 'axios';
import { OcrProvider, OcrResult, OcrImage } from '@domain/ports/ocr-provider.interface';
import {
  MineruConnection,
  mineruConnection,
  parseImageDescriptions,
  toOcrImage,
} from './mineru-utils';
import { MineruTier, MineruV1File, MineruV1Task, MineruV1TaskStatus } from './mineru.types';
import { readZip } from './zip-reader';

const STATUS_MAP: Record<MineruV1TaskStatus, OcrResult['status']> = {
  'waiting-file': 'pending',
  pending: 'pending',
  running: 'processing',
  completed: 'completed',
  partial: 'completed',
  failed: 'failed',
  canceled: 'failed',
};

const MARKDOWN_ENTRY = /(^|\/)markdown\.md$/i;
const IMAGE_ENTRY = /(^|\/)images\/[^/]+$/i;

/**
 * MinerU v1 API (`mineru-kit api-server`, MinerU >= 4.x). Flow per document:
 *   1. POST /v1/tasks with a JSON manifest      -> task_id + file_id
 *   2. PUT  /v1/tasks/{task}/uploads/{file}     -> raw bytes
 *   3. GET  /v1/tasks/{task}                    -> poll status
 *   4. GET  /v1/files/{file}/content            -> ZIP (markdown.md + images/)
 * Quality is chosen per request with MINERU_TIER; when unset the server picks.
 */
@Injectable()
export class MineruAdapter implements OcrProvider {
  private readonly logger = new Logger(MineruAdapter.name);
  private readonly conn: MineruConnection;
  private readonly tier?: MineruTier;

  constructor(config: ConfigService) {
    this.conn = mineruConnection(config);
    this.tier = this.normalizeTier(config.get<string>('MINERU_TIER'));
  }

  /**
   * MinerU 4.1.x solo ofrece `flash`, `basic` y `standard` (GET /v1/tiers).
   * Versiones anteriores usaban `advanced`/`fast`: los mapeamos en vez de
   * enviar un tier inválido, que la API rechaza con 400 "Tier is not available".
   * Un valor desconocido se omite para que el servidor elija el suyo.
   */
  private normalizeTier(raw?: string): MineruTier | undefined {
    if (!raw) return undefined;
    const value = raw.trim().toLowerCase();
    const legacy: Record<string, MineruTier> = {
      advanced: 'standard',
      fast: 'flash',
      high: 'standard',
      lite: 'basic',
    };
    const resolved = legacy[value] ?? value;
    if (resolved === 'flash' || resolved === 'basic' || resolved === 'standard') {
      if (resolved !== value) {
        this.logger.warn(`MINERU_TIER='${value}' ya no existe; usando '${resolved}'`);
      }
      return resolved;
    }
    this.logger.warn(`MINERU_TIER='${value}' desconocido; se usa el tier por defecto del servidor`);
    return undefined;
  }

  async submitTask(fileBuffer: Buffer, filename: string, contentType: string): Promise<string> {
    this.logger.log(
      `Submitting to MinerU v1: ${filename} (${contentType}, tier: ${this.tier ?? 'server default'})`,
    );
    const task = await this.createTask(filename, fileBuffer.length);
    const taskId = task.task_id;
    const file = task.files?.[0];
    if (!taskId || !file?.file_id) {
      throw new Error(`MinerU v1 returned no task/file id: ${JSON.stringify(task).slice(0, 300)}`);
    }
    await this.uploadFile(taskId, file, fileBuffer);
    this.logger.log(`MinerU v1 task submitted: ${taskId}`);
    return taskId;
  }

  async getTaskStatus(taskId: string): Promise<OcrResult> {
    const task = await this.getTask(taskId);
    const file = task.files?.[0];
    // A "partial" task whose (only) file failed is a failure for us.
    const status =
      file?.status === 'failed' ? 'failed' : (STATUS_MAP[task.status ?? 'pending'] ?? 'pending');
    this.logger.log(`MinerU v1 task ${taskId}: ${task.status} (file: ${file?.status ?? '-'})`);
    return { taskId, status, error: file?.error?.message ?? task.error?.message };
  }

  async getTaskResult(taskId: string): Promise<OcrResult> {
    const task = await this.getTask(taskId);
    const file = task.files?.find((f) => f.status === 'completed');
    if (!file?.file_id) {
      throw new Error(`MinerU v1 task ${taskId} has no completed file`);
    }

    const entries = readZip(await this.downloadResult(file.file_id));
    const markdownContent = this.extractMarkdown(entries);
    const images = this.extractImages(entries, markdownContent);

    this.logger.log(
      `MinerU v1 result ${taskId}: markdown ${markdownContent.length} chars, ${images.length} images`,
    );
    return { taskId, status: 'completed', markdownContent, images };
  }

  // ─── HTTP ───

  private async createTask(filename: string, bytes: number): Promise<MineruV1Task> {
    const { data } = await axios.post<MineruV1Task>(
      `${this.conn.baseUrl}/v1/tasks`,
      {
        files: [{ file_name: toSafeFileName(filename), bytes }],
        output_formats: ['default'],
        ...(this.tier ? { tier: this.tier } : {}),
      },
      { headers: { ...this.conn.headers, 'Content-Type': 'application/json' }, timeout: 30000 },
    );
    return data;
  }

  /**
   * Uploads through the configured base URL instead of `upload.url`: the server
   * builds that link from its own bind host (e.g. localhost), which may be
   * unreachable from here (ngrok tunnel, docker network).
   */
  private async uploadFile(taskId: string, file: MineruV1File, bytes: Buffer): Promise<void> {
    await axios.put(`${this.conn.baseUrl}/v1/tasks/${taskId}/uploads/${file.file_id}`, bytes, {
      headers: {
        ...this.conn.headers,
        'Content-Type': 'application/octet-stream',
        ...(file.upload?.headers ?? {}),
      },
      maxBodyLength: Infinity,
      maxContentLength: Infinity,
      timeout: 120000,
    });
  }

  private async getTask(taskId: string): Promise<MineruV1Task> {
    const { data } = await axios.get<MineruV1Task>(`${this.conn.baseUrl}/v1/tasks/${taskId}`, {
      headers: this.conn.headers,
      timeout: 10000,
    });
    return data;
  }

  /** Same base-URL rebuild as uploadFile, for `result_url`. */
  private async downloadResult(fileId: string): Promise<Buffer> {
    const { data } = await axios.get<ArrayBuffer>(
      `${this.conn.baseUrl}/v1/files/${fileId}/content`,
      { headers: this.conn.headers, responseType: 'arraybuffer', timeout: 60000 },
    );
    return Buffer.from(data);
  }

  // ─── ZIP content ───

  private extractMarkdown(entries: Record<string, Buffer>): string {
    const names = Object.keys(entries);
    const key =
      names.find((n) => MARKDOWN_ENTRY.test(n)) ??
      names.find((n) => n.toLowerCase().endsWith('.md'));
    return key ? entries[key].toString('utf8') : '';
  }

  private extractImages(entries: Record<string, Buffer>, markdown: string): OcrImage[] {
    const descriptions = parseImageDescriptions(markdown);
    return (
      Object.entries(entries)
        .filter(([path, bytes]) => IMAGE_ENTRY.test(path) && bytes.length > 0)
        // Bare filename: the worker uses it as the S3 object name.
        .map(([path, bytes]) =>
          toOcrImage(path.split('/').pop()!, bytes.toString('base64'), descriptions),
        )
    );
  }
}

/** v1 requires a plain basename: no '/', '\', ':' or control characters. */
function toSafeFileName(filename: string): string {
  const base = (filename.split(/[\\/]/).pop() ?? '').replace(/[:\u0000-\u001f\u007f]/g, '_');
  return !base.trim() || base === '.' || base === '..' ? 'document' : base;
}
