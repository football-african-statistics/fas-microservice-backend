import { ConfigService } from '@nestjs/config';
import { OcrImage } from '@domain/ports/ocr-provider.interface';

/** Settings shared by both MinerU adapters, read once from the environment. */
export interface MineruConnection {
  baseUrl: string;
  headers: Record<string, string>;
}

export function mineruConnection(config: ConfigService): MineruConnection {
  const baseUrl = config.get<string>('MINERU_URL', 'http://localhost:8000').replace(/\/+$/, '');
  const apiKey = config.get<string>('MINERU_API_KEY');
  return {
    baseUrl,
    headers: {
      // Harmless elsewhere; avoids ngrok's HTML interstitial when tunnelling.
      'ngrok-skip-browser-warning': 'true',
      ...(apiKey ? { Authorization: `Bearer ${apiKey}` } : {}),
    },
  };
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
