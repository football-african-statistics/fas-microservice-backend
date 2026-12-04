import { Injectable, Logger, OnModuleInit } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import * as grpc from '@grpc/grpc-js';
import * as protoLoader from '@grpc/proto-loader';
import { existsSync } from 'fs';
import { join, dirname } from 'path';
import {
  MediaStatusNotifier,
  MediaStatusPayload,
} from '@domain/ports/media-status-notifier.interface';

function resolveProtoPath(): string {
  let dir = __dirname;
  for (let i = 0; i < 10; i++) {
    const candidate = join(dir, 'proto', 'ingestion.proto');
    if (existsSync(candidate)) return candidate;
    dir = dirname(dir);
  }
  throw new Error('apps/proto/ingestion.proto not found');
}

/**
 * Cliente gRPC que notifica al websocket-service los cambios de estado de un
 * media asset, para que los reenvíe en vivo a los clientes suscritos. Mismo
 * mecanismo que DocumentNotifierGrpcAdapter (OCR), apuntando al servicio
 * MediaNotification del mismo proto/puerto. Tolerante a fallos: si el
 * websocket-service no responde, solo loguea un warning.
 */
@Injectable()
export class MediaStatusNotifierGrpcAdapter implements MediaStatusNotifier, OnModuleInit {
  private readonly logger = new Logger(MediaStatusNotifierGrpcAdapter.name);
  private client: any;

  constructor(private readonly config: ConfigService) {}

  onModuleInit() {
    const url = this.config.get('WEBSOCKET_GRPC_URL', 'localhost:50051');
    const protoPath = resolveProtoPath();

    const packageDefinition = protoLoader.loadSync(protoPath, {
      keepCase: true,
      longs: String,
      enums: String,
      defaults: true,
      oneofs: true,
    });
    const proto = (grpc.loadPackageDefinition(packageDefinition) as any).ingestion;
    this.client = new proto.MediaNotification(url, grpc.credentials.createInsecure());

    this.logger.log(`gRPC MediaNotification client connected to ${url}`);
  }

  async notifyStatus(payload: MediaStatusPayload): Promise<void> {
    if (!this.client) return;

    const request = {
      mediaAssetId: payload.mediaAssetId,
      ownerType: payload.ownerType || '',
      ownerId: payload.ownerId || '',
      status: payload.status || '',
      avStatus: payload.avStatus || '',
      transcodeStatus: payload.transcodeStatus || '',
      kind: payload.kind || '',
      message: payload.message || '',
      error: payload.error || '',
    };

    try {
      await new Promise<void>((resolve, reject) => {
        this.client.NotifyMediaStatus(request, (error: any) => {
          if (error) reject(error);
          else resolve();
        });
      });
      this.logger.debug(`Media status published for ${payload.mediaAssetId}`);
    } catch (error: any) {
      this.logger.warn(
        `Could not publish media status for ${payload.mediaAssetId}: ${error.message}`,
      );
    }
  }
}
