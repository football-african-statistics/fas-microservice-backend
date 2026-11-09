/**
 * Response shapes of the MinerU servers we talk to. Only the fields we read are
 * declared; everything is optional because we validate at the boundary.
 */

// ─── v1 API (`mineru-kit api-server`, MinerU >= 4.x) ───

export type MineruV1TaskStatus =
  | 'waiting-file'
  | 'pending'
  | 'running'
  | 'completed'
  | 'partial'
  | 'failed'
  | 'canceled';

export type MineruV1FileStatus = Exclude<MineruV1TaskStatus, 'partial'>;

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

// ─── legacy API (`mineru-api`) ───

export interface MineruLegacyTask {
  task_id?: string;
  status?: 'pending' | 'processing' | 'completed' | 'failed';
  error?: string;
}

export interface MineruLegacyResult {
  results?: Record<string, { md_content?: string; images?: Record<string, string> }>;
}
