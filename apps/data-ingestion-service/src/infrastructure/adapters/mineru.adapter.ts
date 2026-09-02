import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import axios from 'axios';
import FormData from 'form-data';
import { OcrProvider, OcrResult, OcrImage } from '@domain/ports/ocr-provider.interface';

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
    form.append('return_images', 'true');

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
      timeout: 30000,
    });

    this.logger.log(`Task result raw keys: ${JSON.stringify(Object.keys(data))}`);

    const results = data.results || {};
    const firstFile = Object.values(results)[0] as any;

    const markdownContent = firstFile?.md_content || '';
    this.logger.log(`Markdown content length: ${markdownContent.length}`);

    // Map each image name to its VLM description parsed from the markdown.
    const descriptions = this.parseImageDescriptions(markdownContent);

    // Extract images from result
    const images: OcrImage[] = [];
    const rawImages = firstFile?.images || {};

    for (const [imageName, imageData] of Object.entries(rawImages)) {
      if (typeof imageData === 'string' && imageData.length > 0) {
        // Determine content type from filename
        const ext = imageName.split('.').pop()?.toLowerCase();
        const contentType =
          ext === 'png' ? 'image/png' : ext === 'gif' ? 'image/gif' : 'image/jpeg';

        images.push({
          name: imageName,
          data: imageData,
          contentType,
          description: descriptions[imageName] ?? descriptions[`images/${imageName}`],
        });
      }
    }

    this.logger.log(`Extracted ${images.length} images from OCR result`);

    return {
      taskId,
      status: 'completed',
      markdownContent,
      images,
    };
  }

  /**
   * Parse the markdown to associate each image path with the VLM description
   * that follows it, e.g.:
   *   ![](images/abc.jpg)
   *   <details><summary>natural_image</summary>Portrait of a smiling man...</details>
   * Returns a map { "images/abc.jpg": "Portrait of a smiling man..." }.
   */
  private parseImageDescriptions(markdown: string): Record<string, string> {
    const map: Record<string, string> = {};
    // Match an image ref optionally followed by a <details> block with the description.
    const pattern =
      /!\[\]\(([^)]+)\)\s*(?:<details>\s*<summary>[^<]*<\/summary>\s*([\s\S]*?)<\/details>)?/g;
    let m: RegExpExecArray | null;
    while ((m = pattern.exec(markdown)) !== null) {
      const path = m[1]?.trim();
      const desc = m[2]?.trim();
      if (path && desc) {
        map[path] = desc;
        // Also index by bare filename for robustness.
        const bare = path.split('/').pop();
        if (bare) map[bare] = desc;
      }
    }
    return map;
  }
}
