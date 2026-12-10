import { Injectable, Logger } from '@nestjs/common';
// CommonJS interop: `sharp` is a callable export. A default import becomes
// `undefined` under this service's TypeScript settings (seen in production).
import type { Sharp } from 'sharp';
type SharpFactory = (input?: Buffer | string, options?: Record<string, any>) => Sharp;
const sharp = require('sharp') as SharpFactory;

export interface QualityCheckResult {
  valid: boolean;
  score: number; // 0-100
  issues: string[];
}

/**
 * Validates document quality before OCR processing and after OCR extraction.
 * Two-stage validation:
 *   1. Pre-upload: resolution, size, format, blur detection
 *   2. Post-OCR: text length, image-to-text ratio, content density
 */
@Injectable()
export class DocumentQualityService {
  private readonly logger = new Logger(DocumentQualityService.name);

  // Minimum thresholds
  private readonly MIN_FILE_SIZE = 50 * 1024; // 50KB
  private readonly MIN_WIDTH = 600;
  private readonly MIN_HEIGHT = 400;
  private readonly MIN_BLUR_THRESHOLD = 100; // Laplacian variance — below this = too blurry
  private readonly MIN_OCR_TEXT_LENGTH = 50; // chars
  private readonly MIN_QUALITY_SCORE = 30; // below this = POOR_QUALITY

  /**
   * Stage 1: Pre-upload validation.
   * Checks file size, image dimensions, blur, and format.
   * For PDFs, only file size and format are checked.
   */
  async validatePreUpload(fileBuffer: Buffer, contentType: string): Promise<QualityCheckResult> {
    const issues: string[] = [];
    let score = 100;

    // 1. File size check
    if (fileBuffer.length < this.MIN_FILE_SIZE) {
      issues.push(`File too small (${Math.round(fileBuffer.length / 1024)}KB). Minimum: 50KB`);
      score -= 40;
    }

    // 2. Format validation (magic bytes)
    if (!this.isValidFormat(fileBuffer, contentType)) {
      issues.push('Invalid file format. Accepted: PDF, JPEG, PNG');
      score = 0;
      return { valid: false, score, issues };
    }

    // 3. For images: resolution and blur detection
    if (contentType.startsWith('image/')) {
      try {
        const metadata = await sharp(fileBuffer).metadata();

        // Resolution check
        if (
          metadata.width &&
          metadata.height &&
          (metadata.width < this.MIN_WIDTH || metadata.height < this.MIN_HEIGHT)
        ) {
          issues.push(
            `Resolution too low (${metadata.width}x${metadata.height}). Minimum: ${this.MIN_WIDTH}x${this.MIN_HEIGHT}`,
          );
          score -= 30;
        }

        // Blur detection (Laplacian variance)
        const blurScore = await this.detectBlur(fileBuffer);
        if (blurScore < this.MIN_BLUR_THRESHOLD) {
          issues.push(
            `Image appears blurry (sharpness: ${Math.round(blurScore)}). Minimum: ${this.MIN_BLUR_THRESHOLD}`,
          );
          score -= 30;
        }
      } catch (err: any) {
        issues.push(`Cannot analyze image: ${err.message}`);
        score -= 20;
      }
    }

    score = Math.max(0, score);
    const valid = score >= this.MIN_QUALITY_SCORE;

    if (issues.length > 0) {
      this.logger.warn(`Pre-upload quality issues: ${issues.join('; ')} (score: ${score})`);
    }

    return { valid, score, issues };
  }

  /**
   * Stage 2: Post-OCR validation.
   * Checks if MinerU extracted meaningful content.
   */
  validatePostOcr(ocrRawText: string): QualityCheckResult {
    const issues: string[] = [];
    let score = 100;

    // Strip markdown image references to get actual text content
    const textOnly = ocrRawText
      .replace(/!\[.*?\]\(.*?\)/g, '') // remove ![](images/...)
      .replace(/\n+/g, ' ')
      .trim();

    const imageCount = (ocrRawText.match(/!\[.*?\]\(.*?\)/g) || []).length;

    // 1. Text length check
    if (textOnly.length < this.MIN_OCR_TEXT_LENGTH) {
      issues.push(
        `Very little text extracted (${textOnly.length} chars). The document may be unreadable or blank.`,
      );
      score -= 50;
    } else if (textOnly.length < 150) {
      issues.push(`Low text content (${textOnly.length} chars). Extraction may be incomplete.`);
      score -= 20;
    }

    // 2. Image-to-text ratio — lots of images but barely any text
    if (imageCount > 0 && textOnly.length < 100) {
      issues.push(
        `Document is mostly images with no readable text (${imageCount} images, ${textOnly.length} chars).`,
      );
      score -= 30;
    }

    // 3. Repetitive/garbage content detection
    const words = textOnly.split(/\s+/).filter((w) => w.length > 2);
    if (words.length > 10) {
      const uniqueWords = new Set(words.map((w) => w.toLowerCase()));
      const uniqueRatio = uniqueWords.size / words.length;
      if (uniqueRatio < 0.2) {
        issues.push('OCR output appears to be mostly repetitive/garbled text.');
        score -= 30;
      }
    }

    score = Math.max(0, score);
    const valid = score >= this.MIN_QUALITY_SCORE;

    if (issues.length > 0) {
      this.logger.warn(`Post-OCR quality issues: ${issues.join('; ')} (score: ${score})`);
    }

    return { valid, score, issues };
  }

  /**
   * Detect blur using Laplacian variance (edge detection).
   * Higher value = sharper image. Low value = blurry.
   */
  private async detectBlur(fileBuffer: Buffer): Promise<number> {
    // Convert to grayscale and apply Laplacian-like edge detection
    const { data, info } = await sharp(fileBuffer)
      .grayscale()
      .resize(500, 500, { fit: 'inside' }) // normalize size for consistent scoring
      .raw()
      .toBuffer({ resolveWithObject: true });

    const { width, height } = info;
    let sum = 0;
    let sumSq = 0;
    let count = 0;

    // Simple Laplacian: for each pixel, compute difference with neighbors
    for (let y = 1; y < height - 1; y++) {
      for (let x = 1; x < width - 1; x++) {
        const idx = y * width + x;
        const laplacian =
          4 * data[idx] - data[idx - 1] - data[idx + 1] - data[idx - width] - data[idx + width];
        sum += laplacian;
        sumSq += laplacian * laplacian;
        count++;
      }
    }

    const mean = sum / count;
    const variance = sumSq / count - mean * mean;
    return variance;
  }

  /**
   * Check magic bytes to validate file format.
   */
  private isValidFormat(buffer: Buffer, contentType: string): boolean {
    if (buffer.length < 4) return false;

    // PDF: starts with %PDF
    if (contentType === 'application/pdf') {
      return buffer[0] === 0x25 && buffer[1] === 0x50 && buffer[2] === 0x44 && buffer[3] === 0x46;
    }

    // JPEG: starts with FF D8 FF
    if (contentType === 'image/jpeg') {
      return buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff;
    }

    // PNG: starts with 89 50 4E 47
    if (contentType === 'image/png') {
      return buffer[0] === 0x89 && buffer[1] === 0x50 && buffer[2] === 0x4e && buffer[3] === 0x47;
    }

    // Allow other types through (XLSX, etc.)
    return true;
  }
}
