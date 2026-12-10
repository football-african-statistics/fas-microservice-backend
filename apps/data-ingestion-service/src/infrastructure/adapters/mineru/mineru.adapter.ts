import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import axios from 'axios';
import { OcrProvider, OcrResult, OcrImage } from '@domain/ports/ocr-provider.interface';
import {
  MineruConnection,
  mineruConnections,
  parseImageDescriptions,
  toOcrImage,
} from './mineru-utils';
import { MineruTier, MineruV1File, MineruV1Task, MineruV1TaskStatus } from './mineru.types';
import { readZip } from './zip-reader';
import { formatError, isTransientNetworkError } from '../error-utils';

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
  private readonly conns: MineruConnection[];
  private readonly tier?: MineruTier;
  private nextIndex = 0;
  private healthCache = { at: 0, count: 0 };

  constructor(config: ConfigService) {
    this.conns = mineruConnections(config);
    this.tier = this.normalizeTier(config.get<string>('MINERU_TIER'));
    this.logger.log(
      `MinerU endpoints (${this.conns.length}): ${this.conns.map((c) => `${c.baseUrl}(tier:${c.tier ?? this.tier ?? 'default'})`).join(', ')}`,
    );
  }

  /** Numero de endpoints MinerU que responden (cache 15 s). */
  async availableCount(): Promise<number> {
    if (Date.now() - this.healthCache.at < 15_000) return this.healthCache.count;
    const results = await Promise.all(
      this.conns.map((c) =>
        axios
          .get(`${c.baseUrl}/v1/tiers`, { headers: c.headers, timeout: 3000 })
          .then(() => 1)
          .catch(() => 0),
      ),
    );
    this.healthCache = {
      at: Date.now(),
      count: results.reduce((sum, n) => sum + n, 0),
    };
    return this.healthCache.count;
  }

  /** Round-robin sobre los endpoints disponibles. */
  private get conn(): MineruConnection {
    const c = this.conns[this.nextIndex % this.conns.length];
    this.nextIndex = (this.nextIndex + 1) % this.conns.length;
    return c;
  }

  /**
   * Respeta el tier configurado (p. ej. `advanced`, que usa el VLM y captura
   * mejor el texto pequeño de los CV). Solo se degrada a `standard` si la API
   * rechaza el tier —normalmente porque el VLM está caído—, y avisa en el log.
   * Alias antiguos: `fast`→`flash`, `high`→`standard`, `lite`→`basic`.
   */
  private normalizeTier(raw?: string): MineruTier | undefined {
    if (!raw) return undefined;
    const value = raw.trim().toLowerCase();
    const alias: Record<string, MineruTier> = {
      fast: 'flash',
      high: 'standard',
      lite: 'basic',
    };
    const resolved = alias[value] ?? value;
    if (['flash', 'basic', 'standard', 'advanced'].includes(resolved)) {
      return resolved as MineruTier;
    }
    this.logger.warn(`MINERU_TIER='${value}' desconocido; se usa el tier por defecto del servidor`);
    return undefined;
  }

  /** Endpoint elegido para cada tarea (sticky): submit/poll/download van al mismo. */
  private readonly taskConns = new Map<string, MineruConnection>();

  /** Prueba los endpoints en orden round-robin; devuelve el primero que responde. */
  private async submitWithFallback(
    filename: string,
    bytes: number,
  ): Promise<{ task: MineruV1Task; conn: MineruConnection }> {
    let lastErr: any;
    // Reserve the slot BEFORE awaiting: with 2 workers, the await inside
    // createTask would otherwise let both pick the same index (race).
    const start = this.nextIndex;
    this.nextIndex = (this.nextIndex + 1) % this.conns.length;
    for (let i = 0; i < this.conns.length; i++) {
      const conn = this.conns[(start + i) % this.conns.length];
      try {
        const task = await this.createTask(conn, filename, bytes);
        return { task, conn };
      } catch (err: any) {
        lastErr = err;
        this.logger.warn(
          `MinerU endpoint ${conn.baseUrl} rechazó la tarea (${err.message}); probando otro`,
        );
      }
    }
    throw lastErr;
  }

  private connFor(taskId: string): MineruConnection {
    return this.taskConns.get(taskId) ?? this.conns[0];
  }

  async submitTask(fileBuffer: Buffer, filename: string, contentType: string): Promise<string> {
    const { task, conn } = await this.submitWithFallback(filename, fileBuffer.length);
    this.logger.log(
      `Submitting to MinerU v1: ${filename} (${contentType}, tier: ${conn.tier ?? this.tier ?? 'server default'}, endpoint: ${conn.baseUrl})`,
    );
    const taskId = task.task_id;
    const file = task.files?.[0];
    if (!taskId || !file?.file_id) {
      throw new Error(`MinerU v1 returned no task/file id: ${JSON.stringify(task).slice(0, 300)}`);
    }
    this.taskConns.set(taskId, conn);
    try {
      await this.uploadFile(conn, taskId, file, fileBuffer);
    } catch (err: any) {
      this.taskConns.delete(taskId);
      throw err;
    }
    this.logger.log(`MinerU v1 task submitted: ${taskId} -> ${conn.baseUrl}`);
    return taskId;
  }

  async getTaskStatus(taskId: string): Promise<OcrResult> {
    const conn = this.connFor(taskId);
    const task = await this.getTask(conn, taskId);
    const file = task.files?.[0];
    const fileReady = task.files?.some((f) => f.status === 'completed');
    // El task puede marcar "completed" antes de que el fichero este listo.
    // Seguir en "processing" hace que el worker siga sondeando hasta que lo este.
    const status =
      file?.status === 'failed'
        ? 'failed'
        : task.status === 'completed' && !fileReady
          ? 'processing'
          : (STATUS_MAP[task.status ?? 'pending'] ?? 'pending');
    this.logger.log(
      `MinerU v1 task ${taskId}: ${task.status} (file: ${file?.status ?? '-'}) @ ${conn.baseUrl}`,
    );
    return { taskId, status, error: file?.error?.message ?? task.error?.message };
  }

  async getTaskResult(taskId: string): Promise<OcrResult> {
    const conn = this.connFor(taskId);
    let file = (await this.getTask(conn, taskId)).files?.find((f) => f.status === 'completed');
    // El task puede marcar "completed" antes de que el fichero lo esté.
    // Esperar unos segundos evita falsos "no completed file".
    for (let attempt = 0; !file && attempt < 12; attempt++) {
      await new Promise((resolve) => setTimeout(resolve, 2000));
      file = (await this.getTask(conn, taskId)).files?.find((f) => f.status === 'completed');
    }
    if (!file?.file_id) {
      throw new Error(`MinerU v1 task ${taskId} has no completed file`);
    }

    const entries = readZip(await this.downloadResult(conn, file.file_id));
    const markdownContent = this.extractMarkdown(entries);
    const images = this.extractImages(entries, markdownContent);
    this.taskConns.delete(taskId);

    this.logger.log(
      `MinerU v1 result ${taskId}: markdown ${markdownContent.length} chars, ${images.length} images`,
    );
    return { taskId, status: 'completed', markdownContent, images };
  }

  // ─── HTTP ───

  private async createTask(
    conn: MineruConnection,
    filename: string,
    bytes: number,
  ): Promise<MineruV1Task> {
    const tier = conn.tier ?? this.tier;
    const body = {
      files: [{ file_name: toSafeFileName(filename), bytes }],
      output_formats: ['default'],
      ...(tier ? { tier } : {}),
    };
    const config = {
      headers: { ...conn.headers, 'Content-Type': 'application/json' },
      // El endpoint serverless tarda ~50s en arrancar la primera vez (modelo
      // en GPU); 30s daba timeout antes de que aceptara la tarea.
      timeout: 120000,
    };
    try {
      const { data } = await axios.post<MineruV1Task>(`${conn.baseUrl}/v1/tasks`, body, config);
      return data;
    } catch (err: any) {
      // `advanced` depende del VLM: si está caído, la API responde 400. En ese
      // caso degradamos SOLO esta tarea a `standard` para no perder el pipeline.
      const unavailableTier =
        err?.response?.status === 400 && /tier/i.test(err?.response?.data?.message ?? '') && !!tier;
      if (!unavailableTier) throw err;
      this.logger.warn(
        `MinerU rechazó el tier '${tier}' en ${conn.baseUrl}; usando 'standard' para esta tarea`,
      );
      const { data } = await axios.post<MineruV1Task>(
        `${conn.baseUrl}/v1/tasks`,
        { ...body, tier: 'standard' },
        config,
      );
      return data;
    }
  }

  /**
   * Uploads through the configured base URL instead of `upload.url`: the server
   * builds that link from its own bind host (e.g. localhost), which may be
   * unreachable from here (ngrok tunnel, docker network).
   */
  private async uploadFile(
    conn: MineruConnection,
    taskId: string,
    file: MineruV1File,
    bytes: Buffer,
  ): Promise<void> {
    await axios.put(`${conn.baseUrl}/v1/tasks/${taskId}/uploads/${file.file_id}`, bytes, {
      headers: {
        ...conn.headers,
        'Content-Type': 'application/octet-stream',
        ...(file.upload?.headers ?? {}),
      },
      maxBodyLength: Infinity,
      maxContentLength: Infinity,
      timeout: 120000,
    });
  }

  private async getTask(conn: MineruConnection, taskId: string): Promise<MineruV1Task> {
    return this.withTransientRetry(async () => {
      const { data } = await axios.get<MineruV1Task>(`${conn.baseUrl}/v1/tasks/${taskId}`, {
        headers: conn.headers,
        // Un arranque en frio del endpoint remoto puede tardar mas de 10s.
        timeout: 30000,
      });
      return data;
    }, `GET /v1/tasks/${taskId}`);
  }

  /** Same base-URL rebuild as uploadFile, for `result_url`. */
  private async downloadResult(conn: MineruConnection, fileId: string): Promise<Buffer> {
    return this.withTransientRetry(async () => {
      const { data } = await axios.get<ArrayBuffer>(`${conn.baseUrl}/v1/files/${fileId}/content`, {
        headers: conn.headers,
        responseType: 'arraybuffer',
        timeout: 60000,
      });
      return Buffer.from(data);
    }, `GET /v1/files/${fileId}/content`);
  }

  /**
   * Short in-process retry for transient network/TLS failures (Cloudflare
   * tunnels occasionally reset a keep-alive socket). Permanent HTTP errors
   * and MinerU task failures are returned immediately.
   */
  private async withTransientRetry<T>(operation: () => Promise<T>, label: string): Promise<T> {
    for (let attempt = 0; ; attempt++) {
      try {
        return await operation();
      } catch (error) {
        if (attempt >= 2 || !isTransientNetworkError(error)) throw error;
        const delay = 500 * 2 ** attempt + Math.floor(Math.random() * 250);
        this.logger.warn(
          `${label} fallo transitorio (${attempt + 1}/3): ${formatError(error)}; reintento en ${delay}ms`,
        );
        await new Promise((resolve) => setTimeout(resolve, delay));
      }
    }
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
