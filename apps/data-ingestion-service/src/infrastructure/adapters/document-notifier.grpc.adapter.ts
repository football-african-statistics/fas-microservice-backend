import { Injectable, Logger, OnModuleInit } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import * as grpc from '@grpc/grpc-js';
import * as protoLoader from '@grpc/proto-loader';
import { existsSync } from 'fs';
import { join, dirname } from 'path';
import {
  DocumentNotifier,
  DocumentProgressPayload,
} from '@domain/ports/document-notifier.interface';

function resolveProtoPath(): string {
  let dir = __dirname;
  for (let i = 0; i < 10; i++) {
    const candidate = join(dir, 'proto', 'ingestion.proto');
    if (existsSync(candidate)) return candidate;
    dir = dirname(dir);
  }
  throw new Error('apps/proto/ingestion.proto not found');
}

@Injectable()
export class DocumentNotifierGrpcAdapter implements DocumentNotifier, OnModuleInit {
  private readonly logger = new Logger(DocumentNotifierGrpcAdapter.name);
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
    this.client = new proto.DocumentNotification(url, grpc.credentials.createInsecure());

    this.logger.log(`gRPC DocumentNotification client connected to ${url}`);
  }

  async notifyProgress(payload: DocumentProgressPayload): Promise<void> {
    if (!this.client) return;

    const request = {
      documentId: payload.documentId,
      documentType: payload.documentType,
      status: payload.status,
      message: payload.message || '',
      error: payload.error || '',
      ocrRawText: payload.ocrRawText || '',
      extractedDataJson: payload.extractedData ? JSON.stringify(payload.extractedData) : '',
    };

    try {
      await new Promise<void>((resolve, reject) => {
        // Deadline: si el websocket no responde (p. ej. pubsub caido), el job
        // de OCR no debe quedarse esperando forever en notifyProgress.
        this.client.NotifyDocumentProgress(
          request,
          new grpc.Metadata(),
          { deadline: Date.now() + 5000 },
          (error: any) => {
            if (error) reject(error);
            else resolve();
          },
        );
      });
      this.logger.debug(`Progress ${payload.status} published for ${payload.documentId}`);
    } catch (error: any) {
      this.logger.warn(
        `Could not publish progress ${payload.status} for ${payload.documentId}: ${error.message}`,
      );
    }
  }
}
