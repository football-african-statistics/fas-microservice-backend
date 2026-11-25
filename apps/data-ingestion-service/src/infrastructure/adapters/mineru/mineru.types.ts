/**
 * Response shapes of the MinerU v1 API (`mineru-kit api-server`, MinerU >= 4.x).
 * Only the fields we read are declared; everything is optional because we
 * validate at the boundary.
 */

export type MineruV1TaskStatus =
  | 'waiting-file'
  | 'pending'
  | 'running'
  | 'completed'
  | 'partial'
  | 'failed'
  | 'canceled';

export type MineruV1FileStatus = Exclude<MineruV1TaskStatus, 'partial'>;

/**
 * Tiers de MinerU 4.x. `advanced` usa el VLM (llama.cpp) y da mejor calidad en
 * fotos/documentos escaneados; solo está disponible cuando ese servicio corre.
 */
export type MineruTier = 'flash' | 'basic' | 'standard' | 'advanced';

export interface MineruV1Error {
  code?: string;
  message?: string;
}

export interface MineruV1File {
  file_id?: string;
  file_name?: string;
  status?: MineruV1FileStatus;
  upload?: { url?: string; headers?: Record<string, string> } | null;
  result_url?: string | null;
  error?: MineruV1Error | null;
}

export interface MineruV1Task {
  task_id?: string;
  status?: MineruV1TaskStatus;
  files?: MineruV1File[];
  error?: MineruV1Error | null;
}
