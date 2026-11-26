import { ConfigService } from '@nestjs/config';
import { OcrImage } from '@domain/ports/ocr-provider.interface';

/** MinerU connection settings, read once from the environment. */
export interface MineruConnection {
  baseUrl: string;
  headers: Record<string, string>;
}

function makeConnection(baseUrl: string, apiKey?: string): MineruConnection {
  return {
    baseUrl: baseUrl.replace(/\/+$/, ''),
    headers: {
      // Harmless elsewhere; avoids ngrok's HTML interstitial when tunnelling.
      'ngrok-skip-browser-warning': 'true',
      ...(apiKey ? { Authorization: `Bearer ${apiKey}` } : {}),
    },
  };
}

/** Single endpoint (legacy). */
export function mineruConnection(config: ConfigService): MineruConnection {
  return makeConnection(
    config.get<string>('MINERU_URL', 'http://localhost:8000'),
    config.get<string>('MINERU_API_KEY'),
  );
}

/**
 * Multiple endpoints for parallel OCR. Set MINERU_URLS to a comma-separated
 * list (e.g. `https://tunnel,http://localhost:8000`). Falls back to the
 * legacy MINERU_URL when unset.
 */
export function mineruConnections(config: ConfigService): MineruConnection[] {
  const raw = config.get<string>('MINERU_URLS')?.trim();
  const urls = raw
    ? raw
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean)
    : [config.get<string>('MINERU_URL', 'http://localhost:8000')];
  const apiKey = config.get<string>('MINERU_API_KEY');
  return urls.map((url) => makeConnection(url, apiKey));
}

export function imageContentType(name: string): string {
  const ext = name.split('.').pop()?.toLowerCase();
  if (ext === 'png') return 'image/png';
  if (ext === 'gif') return 'image/gif';
  return 'image/jpeg';
}

/**
 * Maps each image path in the markdown to the VLM description that follows it:
 *   ![](images/abc.jpg)
 *   <details><summary>natural_image</summary>Portrait of a man...</details>
 * Indexed by both the full path and the bare filename. Lower MinerU tiers emit
 * no descriptions, in which case the map is empty.
 */
export function parseImageDescriptions(markdown: string): Record<string, string> {
  const map: Record<string, string> = {};
  const pattern =
    /!\[\]\(([^)]+)\)\s*(?:<details>\s*<summary>[^<]*<\/summary>\s*([\s\S]*?)<\/details>)?/g;
  for (const [, rawPath, rawDesc] of markdown.matchAll(pattern)) {
    const path = rawPath?.trim();
    const desc = rawDesc?.trim();
    if (!path || !desc) continue;
    map[path] = desc;
    const bare = path.split('/').pop();
    if (bare) map[bare] = desc;
  }
  return map;
}

/** Builds an OcrImage, attaching the markdown description when there is one. */
export function toOcrImage(
  name: string,
  base64: string,
  descriptions: Record<string, string>,
): OcrImage {
  return {
    name,
    data: base64,
    contentType: imageContentType(name),
    description: descriptions[name] ?? descriptions[`images/${name}`],
  };
}
