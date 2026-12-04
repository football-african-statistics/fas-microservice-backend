import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import {
  S3Client,
  PutObjectCommand,
  DeleteObjectCommand,
  GetObjectCommand,
  GetObjectTaggingCommand,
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

/**
 * TTL (segundos) de las URLs/cookies firmadas por tipo de recurso (OBS-15).
 * Se diferencian a propósito: el manifest se refresca seguido y vive poco; los
 * segmentos duran algo más para cubrir el buffer de reproducción; las imágenes
 * aguantan más al ser estáticas. Ajustables por env sin redeploy.
 */
export const SIGNED_URL_TTL = {
  /** Manifest HLS (.m3u8). */
  manifest: 300,
  /** Segmentos de video (.ts). */
  segment: 600,
  /** Imágenes y documentos (lectura estática). */
  image: 3600,
  /** Ticket de reproducción (cookies que cubren todo el prefijo HLS de un partido). */
  playback: 7200,
} as const;

export type SignedResourceKind = keyof typeof SIGNED_URL_TTL;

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
  /** TTL firmados por tipo de recurso; defaults de SIGNED_URL_TTL, override por env. */
  private readonly ttl: Record<SignedResourceKind, number>;

  constructor(private readonly config: ConfigService) {
    this.region = this.config.get('AWS_REGION', 'eu-west-3');
    this.bucket = this.config.get('S3_BUCKET', 'fas-platform-media');
    this.cdnUrl = this.config.get('CDN_URL'); // CloudFront URL (optional)
    this.distributionId = this.config.get('CLOUDFRONT_DISTRIBUTION_ID');
    this.cfKeyPairId = this.config.get('CLOUDFRONT_KEY_PAIR_ID');
    // The private key is PEM. Support a literal env with escaped newlines.
    const rawKey = this.config.get<string>('CLOUDFRONT_PRIVATE_KEY');
    this.cfPrivateKey = rawKey ? rawKey.replace(/\\n/g, '\n') : undefined;

    this.ttl = {
      manifest: this.config.get<number>('SIGNED_TTL_MANIFEST', SIGNED_URL_TTL.manifest),
      segment: this.config.get<number>('SIGNED_TTL_SEGMENT', SIGNED_URL_TTL.segment),
      image: this.config.get<number>('SIGNED_TTL_IMAGE', SIGNED_URL_TTL.image),
      playback: this.config.get<number>('SIGNED_TTL_PLAYBACK', SIGNED_URL_TTL.playback),
    };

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

    // Cast por duplicidad de @smithy/types entre clientes AWS del workspace.
    const uploadUrl = await getSignedUrl(this.s3 as any, command as any, { expiresIn });
    const publicUrl = this.getPublicUrl(key);

    this.logger.debug(`Upload URL generated: ${key}`);

    return { uploadUrl, key, publicUrl };
  }

  /**
   * Generate a presigned URL for reading a private file.
   * @param key - S3 key
   * @param expiresIn - seconds (default: TTL de imágenes/documentos, OBS-15)
   */
  async getReadUrl(key: string, expiresIn = this.ttl.image): Promise<string> {
    const command = new GetObjectCommand({
      Bucket: this.bucket,
      Key: key,
    });

    return getSignedUrl(this.s3 as any, command as any, { expiresIn });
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

  /** TTL (segundos) del ticket de reproducción de video HLS. */
  get playbackTicketTtl(): number {
    return this.ttl.playback;
  }

  /** TTL (segundos) de los segmentos .ts firmados. */
  get segmentTtl(): number {
    return this.ttl.segment;
  }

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
    expiresIn = this.ttl.playback,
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
  getSignedCloudFrontUrl(key: string, expiresIn = this.ttl.segment): string {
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

  /**
   * Lee las tags de un objeto S3 como un diccionario {clave: valor}. Devuelve
   * {} si el objeto no tiene tags. Se usa para leer `av-status`/`av-signature`
   * que escribe la Lambda antivirus. Si el objeto ya no existe (p.ej. fue movido
   * a cuarentena), lanza, y el llamador debe interpretarlo como no-limpio.
   */
  async getObjectTags(key: string): Promise<Record<string, string>> {
    const res = await this.s3.send(
      new GetObjectTaggingCommand({ Bucket: this.bucket, Key: key.replace(/^\//, '') }),
    );
    const out: Record<string, string> = {};
    for (const t of res.TagSet ?? []) {
      if (t.Key) out[t.Key] = t.Value ?? '';
    }
    return out;
  }

  /** Descarga el contenido de un objeto S3 como texto (UTF-8). */
  async getObjectText(key: string): Promise<string> {
    const res = await this.s3.send(
      new GetObjectCommand({ Bucket: this.bucket, Key: key.replace(/^\//, '') }),
    );
    // El Body del SDK v3 expone transformToString() en Node y navegador.
    return (
      res.Body as unknown as { transformToString: () => Promise<string> }
    ).transformToString();
  }

  /**
   * Prepara un paquete HLS totalmente firmado para reproducción cross-origin SIN
   * cookies: lee el manifest maestro y los de rendition desde S3 y reescribe
   * cada referencia (variantes .m3u8 y segmentos .ts) a una URL de CloudFront
   * firmada individualmente. El cliente reconstruye los manifests como blobs y
   * los pasa a hls.js; los .ts (el grueso del tráfico) se piden firmados
   * directamente al CDN, sin pasar por el backend y sin depender de cookies.
   *
   * @param playbackKey clave S3 del manifest maestro (p.ej. `.../hls/index.m3u8`).
   * @param expiresIn   validez de las URLs firmadas en segundos.
   * @returns master = m3u8 maestro reescrito (variantes → marcadores `rendition:<idx>`);
   *          renditions[] = cada variante con su m3u8 reescrito (.ts ya firmados).
   */
  async buildSignedHlsPackage(
    playbackKey: string,
    expiresIn = this.ttl.segment,
  ): Promise<{ master: string; renditions: Array<{ content: string }> }> {
    this.assertCfConfig();

    const cleanKey = playbackKey.replace(/^\//, '');
    const dir = cleanKey.slice(0, cleanKey.lastIndexOf('/')); // prefijo HLS, sin barra final

    // El manifest maestro puede no existir con el nombre esperado (assets
    // antiguos usaban el basename del input). Si falla, se resuelve el primero
    // que no sea una variante (sin sufijo _<res>) listando el prefijo.
    let masterKey = cleanKey;
    let masterRaw: string;
    try {
      masterRaw = await this.getObjectText(masterKey);
    } catch {
      masterKey = await this.resolveMasterManifestKey(dir);
      masterRaw = await this.getObjectText(masterKey);
    }

    // Reescribe el maestro: cada línea que apunte a una variante .m3u8 se
    // sustituye por un marcador `rendition:<idx>`; el cliente lo mapea al blob
    // del manifest de variante ya firmado (renditions[idx]).
    const renditions: Array<{ content: string }> = [];
    const masterLines = masterRaw.split('\n');
    const rewrittenMaster: string[] = [];

    for (const line of masterLines) {
      const trimmed = line.trim();
      if (trimmed && !trimmed.startsWith('#') && trimmed.endsWith('.m3u8')) {
        const variantKey = `${dir}/${trimmed}`;
        const variantRaw = await this.getObjectText(variantKey);
        const signedVariant = this.signManifestSegments(variantRaw, dir, expiresIn);
        const idx = renditions.push({ content: signedVariant }) - 1;
        rewrittenMaster.push(`rendition:${idx}`);
      } else {
        rewrittenMaster.push(line);
      }
    }

    return { master: rewrittenMaster.join('\n'), renditions };
  }

  /**
   * Reescribe un manifest de variante: cada segmento .ts relativo se convierte
   * en una URL de CloudFront firmada. Las directivas (#...) se preservan.
   */
  private signManifestSegments(manifest: string, dir: string, expiresIn: number): string {
    return manifest
      .split('\n')
      .map((line) => {
        const trimmed = line.trim();
        if (trimmed && !trimmed.startsWith('#') && trimmed.endsWith('.ts')) {
          return this.getSignedCloudFrontUrl(`${dir}/${trimmed}`, expiresIn);
        }
        return line;
      })
      .join('\n');
  }

  /**
   * Busca en un prefijo HLS el manifest maestro (el único .m3u8 sin sufijo de
   * resolución `_\d+`). Fallback para assets cuyo playbackKey no coincide con el
   * nombre real generado por el transcodificador.
   */
  private async resolveMasterManifestKey(dir: string): Promise<string> {
    const list = await this.s3.send(
      new ListObjectsV2Command({ Bucket: this.bucket, Prefix: `${dir}/` }),
    );
    const manifests = (list.Contents ?? []).map((o) => o.Key!).filter((k) => k.endsWith('.m3u8'));
    const master = manifests.find((k) => !/_\d+\.m3u8$/.test(k));
    if (!master) {
      throw new Error(`No se encontró el manifest maestro HLS en ${dir}`);
    }
    return master;
  }
}
