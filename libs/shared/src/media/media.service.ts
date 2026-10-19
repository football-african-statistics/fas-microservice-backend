import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import {
  S3Client,
  PutObjectCommand,
  DeleteObjectCommand,
  GetObjectCommand,
  ListObjectsV2Command,
  CopyObjectCommand,
} from '@aws-sdk/client-s3';
import { CloudFrontClient, CreateInvalidationCommand } from '@aws-sdk/client-cloudfront';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';
import {
  getSignedCookies as cfGetSignedCookies,
  getSignedUrl as cfGetSignedUrl,
} from '@aws-sdk/cloudfront-signer';

export interface UploadUrlResult {
  uploadUrl: string;
  key: string;
  publicUrl: string;
}

@Injectable()
export class MediaService {
  private readonly logger = new Logger(MediaService.name);
  private readonly s3: S3Client;
  private readonly cloudfront: CloudFrontClient;
  private readonly bucket: string;
  private readonly region: string;
  private readonly cdnUrl?: string;
  private readonly distributionId?: string;
  // CloudFront signed URL/cookie signing (for protected HLS video delivery).
  private readonly cfKeyPairId?: string;
  private readonly cfPrivateKey?: string;

  constructor(private readonly config: ConfigService) {
    this.region = this.config.get('AWS_REGION', 'eu-west-3');
    this.bucket = this.config.get('S3_BUCKET', 'fas-platform-media');
    this.cdnUrl = this.config.get('CDN_URL'); // CloudFront URL (optional)
    this.distributionId = this.config.get('CLOUDFRONT_DISTRIBUTION_ID');
    this.cfKeyPairId = this.config.get('CLOUDFRONT_KEY_PAIR_ID');
    // The private key is PEM. Support a literal env with escaped newlines.
    const rawKey = this.config.get<string>('CLOUDFRONT_PRIVATE_KEY');
    this.cfPrivateKey = rawKey ? rawKey.replace(/\\n/g, '\n') : undefined;

    this.s3 = new S3Client({
      region: this.region,
      credentials: {
        accessKeyId:
          this.config.get('AWS_S3_ACCESS_KEY_ID') || this.config.get('AWS_ACCESS_KEY_ID', ''),
        secretAccessKey:
          this.config.get('AWS_S3_SECRET_ACCESS_KEY') ||
          this.config.get('AWS_SECRET_ACCESS_KEY', ''),
      },
      // Avoid the default checksum params (x-amz-checksum-mode) leaking into
      // presigned GET URLs — browsers cannot satisfy them and the image fails.
      responseChecksumValidation: 'WHEN_REQUIRED',
      requestChecksumCalculation: 'WHEN_REQUIRED',
    });

    this.cloudfront = new CloudFrontClient({
      region: this.region,
      credentials: {
        accessKeyId:
          this.config.get('AWS_S3_ACCESS_KEY_ID') || this.config.get('AWS_ACCESS_KEY_ID', ''),
        secretAccessKey:
          this.config.get('AWS_S3_SECRET_ACCESS_KEY') ||
          this.config.get('AWS_SECRET_ACCESS_KEY', ''),
      },
    });
  }

  /**
   * Generate a presigned URL for the frontend to upload directly to S3.
   * @param folder - e.g. 'players', 'match-sheets', 'teams', 'documents'
   * @param filename - original filename
   * @param contentType - MIME type (image/jpeg, application/pdf, etc.)
   * @param expiresIn - seconds until URL expires (default 5 min)
   */
  async getUploadUrl(
    folder: string,
    filename: string,
    contentType: string,
    expiresIn = 300,
  ): Promise<UploadUrlResult> {
    const timestamp = Date.now();
    const sanitized = filename.replace(/[^a-zA-Z0-9._-]/g, '_');
    const key = `${folder}/${timestamp}_${sanitized}`;

    const command = new PutObjectCommand({
      Bucket: this.bucket,
      Key: key,
      ContentType: contentType,
    });

    const uploadUrl = await getSignedUrl(this.s3, command, { expiresIn });
    const publicUrl = this.getPublicUrl(key);

    this.logger.debug(`Upload URL generated: ${key}`);

    return { uploadUrl, key, publicUrl };
  }

  /**
   * Generate a presigned URL for reading a private file.
   * @param key - S3 key
   * @param expiresIn - seconds (default 1 hour)
   */
  async getReadUrl(key: string, expiresIn = 3600): Promise<string> {
    const command = new GetObjectCommand({
      Bucket: this.bucket,
      Key: key,
    });

    return getSignedUrl(this.s3, command, { expiresIn });
  }

  /**
   * Get public URL (via CDN if configured, otherwise S3 direct).
   */
  getPublicUrl(key: string): string {
    if (this.cdnUrl) {
      return `${this.cdnUrl}/${key}`;
    }
    return `https://${this.bucket}.s3.${this.region}.amazonaws.com/${key}`;
  }

  /**
   * Delete a file from S3.
   */
  async delete(key: string): Promise<void> {
    await this.s3.send(
      new DeleteObjectCommand({
        Bucket: this.bucket,
        Key: key,
      }),
    );
    this.logger.debug(`Deleted: ${key}`);
  }

  /**
   * Delete all files under a given S3 prefix (folder).
   * Useful for cleaning up all artifacts of an ingestion document.
   */
  async deleteByPrefix(prefix: string): Promise<number> {
    let deleted = 0;
    let continuationToken: string | undefined;

    do {
      const list = await this.s3.send(
        new ListObjectsV2Command({
          Bucket: this.bucket,
          Prefix: prefix,
          ContinuationToken: continuationToken,
        }),
      );

      if (list.Contents) {
        for (const obj of list.Contents) {
          if (obj.Key) {
            await this.s3.send(new DeleteObjectCommand({ Bucket: this.bucket, Key: obj.Key }));
            deleted++;
          }
        }
      }

      continuationToken = list.IsTruncated ? list.NextContinuationToken : undefined;
    } while (continuationToken);

    this.logger.debug(`Deleted ${deleted} objects with prefix: ${prefix}`);
    return deleted;
  }

  /**
   * Upload a file buffer directly to S3 (server-side upload).
   * @param folder - e.g. 'player-cvs', 'match-sheets'
   * @param filename - original filename
   * @param body - file content as Buffer
   * @param contentType - MIME type
   */
  async upload(
    folder: string,
    filename: string,
    body: Buffer,
    contentType: string,
  ): Promise<{ key: string; publicUrl: string }> {
    const timestamp = Date.now();
    const sanitized = filename.replace(/[^a-zA-Z0-9._-]/g, '_');
    const key = `${folder}/${timestamp}_${sanitized}`;

    await this.s3.send(
      new PutObjectCommand({
        Bucket: this.bucket,
        Key: key,
        Body: body,
        ContentType: contentType,
      }),
    );

    const publicUrl = this.getPublicUrl(key);
    this.logger.debug(`Uploaded: ${key} (${body.length} bytes)`);

    return { key, publicUrl };
  }

  /**
   * Copy an object within the bucket to a new key (server-side copy, no download).
   * Used to move an ingestion image to a permanent location (e.g. players/<id>/…)
   * so the entity's image survives deletion of the source ingestion document.
   * @param sourceKey - existing S3 key
   * @param destFolder - destination folder, e.g. 'players/<playerId>'
   * @param filename - destination filename (extension preserved from source if omitted)
   * @returns the new key and its public URL
   */
  async copy(
    sourceKey: string,
    destFolder: string,
    filename?: string,
  ): Promise<{ key: string; publicUrl: string }> {
    const ext = sourceKey.includes('.') ? sourceKey.slice(sourceKey.lastIndexOf('.')) : '';
    const name = filename ?? `${Date.now()}${ext}`;
    const sanitized = name.replace(/[^a-zA-Z0-9._-]/g, '_');
    const key = `${destFolder}/${sanitized}`;

    await this.s3.send(
      new CopyObjectCommand({
        Bucket: this.bucket,
        CopySource: `${this.bucket}/${encodeURIComponent(sourceKey).replace(/%2F/g, '/')}`,
        Key: key,
      }),
    );

    const publicUrl = this.getPublicUrl(key);
    this.logger.debug(`Copied ${sourceKey} → ${key}`);
    return { key, publicUrl };
  }

  /**
   * Invalidate CloudFront cache for given paths.
   * @param paths - array of paths to invalidate (e.g. ['/ingestion/uuid/images/*'])
   */
  async invalidateCdn(paths: string[]): Promise<void> {
    if (!this.distributionId || !this.cdnUrl) {
      this.logger.debug('CDN invalidation skipped — no distributionId configured');
      return;
    }

    try {
      await this.cloudfront.send(
        new CreateInvalidationCommand({
          DistributionId: this.distributionId,
          InvalidationBatch: {
            CallerReference: `${Date.now()}-${Math.random().toString(36).slice(2)}`,
            Paths: {
              Quantity: paths.length,
              Items: paths.map((p) => (p.startsWith('/') ? p : `/${p}`)),
            },
          },
        }),
      );
      this.logger.debug(`CDN invalidation created for ${paths.length} paths`);
    } catch (err: any) {
      this.logger.warn(`CDN invalidation failed: ${err.message}`);
    }
  }

  // ─── CloudFront protected delivery (HLS video) ──────────────────────────────

  /** True si hay configuración suficiente para firmar con CloudFront. */
  canSignCloudFront(): boolean {
    return Boolean(this.cdnUrl && this.cfKeyPairId && this.cfPrivateKey);
  }

  private assertCfConfig() {
    if (!this.canSignCloudFront()) {
      throw new Error(
        'CloudFront signing not configured. Set CDN_URL, CLOUDFRONT_KEY_PAIR_ID and ' +
          'CLOUDFRONT_PRIVATE_KEY to enable protected video delivery.',
      );
    }
  }

  /**
   * Firma un conjunto de cookies de CloudFront que autorizan el acceso a TODOS
   * los objetos bajo un prefijo (p.ej. `media/team/<id>/hls/*`). Es la vía
   * recomendada para HLS: una sola autorización cubre el manifest y todos los
   * segmentos. Las cookies expiran a los `expiresIn` segundos.
   *
   * @param resourcePathPattern prefijo relativo (sin dominio), con comodín, p.ej.
   *   `media/team/123/hls/*`. Se compone con CDN_URL para formar la policy.
   * @param expiresIn segundos de validez (default 2h, suficiente para un partido).
   * @returns pares nombre/valor de cookie (CloudFront-Policy, -Signature, -Key-Pair-Id)
   */
  getSignedCookies(
    resourcePathPattern: string,
    expiresIn = 7200,
  ): Array<{ name: string; value: string }> {
    this.assertCfConfig();
    const base = this.cdnUrl!.replace(/\/$/, '');
    const path = resourcePathPattern.replace(/^\//, '');
    const resourceUrl = `${base}/${path}`;
    const dateLessThan = new Date(Date.now() + expiresIn * 1000).toISOString();

    const policy = JSON.stringify({
      Statement: [
        {
          Resource: resourceUrl,
          Condition: {
            DateLessThan: { 'AWS:EpochTime': Math.floor(Date.now() / 1000) + expiresIn },
          },
        },
      ],
    });

    const cookies = cfGetSignedCookies({
      keyPairId: this.cfKeyPairId!,
      privateKey: this.cfPrivateKey!,
      policy,
    });

    this.logger.debug(`Signed CloudFront cookies for ${resourceUrl} (expires ${dateLessThan})`);
    return Object.entries(cookies).map(([name, value]) => ({ name, value: String(value) }));
  }

  /**
   * Firma una URL individual de CloudFront (p.ej. el propio manifest .m3u8 o un
   * thumbnail). Para HLS se suele usar junto con cookies: la URL del manifest
   * firmada + cookies que cubren los segmentos.
   */
  getSignedCloudFrontUrl(key: string, expiresIn = 7200): string {
    this.assertCfConfig();
    const base = this.cdnUrl!.replace(/\/$/, '');
    const url = `${base}/${key.replace(/^\//, '')}`;
    return cfGetSignedUrl({
      url,
      keyPairId: this.cfKeyPairId!,
      privateKey: this.cfPrivateKey!,
      dateLessThan: new Date(Date.now() + expiresIn * 1000).toISOString(),
    });
  }

  /** URL (sin firmar) de un objeto servido por CloudFront. */
  getCdnUrl(key: string): string {
    const base = (this.cdnUrl ?? '').replace(/\/$/, '');
    return `${base}/${key.replace(/^\//, '')}`;
  }
}
