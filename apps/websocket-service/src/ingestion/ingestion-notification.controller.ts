import { Controller, Inject, Logger } from '@nestjs/common';
import { GrpcMethod } from '@nestjs/microservices';
import { RedisPubSub } from 'graphql-redis-subscriptions';
import { PUB_SUB } from '../pubsub/pubsub.module';
import { SUBSCRIPTION_EVENTS } from './constants/events';
import { DocumentProgressResponse } from '@ingestion/interfaces/document-progress-response.interface';

export interface DocumentProgressRequest {
  documentId: string;
  documentType?: string;
  status: string;
  message?: string;
  error?: string;
  ocrRawText?: string;
  extractedDataJson?: string;
}

@Controller()
export class IngestionNotificationController {
  private readonly logger = new Logger(IngestionNotificationController.name);

  constructor(@Inject(PUB_SUB) private readonly pubSub: RedisPubSub) {}

  @GrpcMethod('DocumentNotification', 'NotifyDocumentProgress')
  async notifyDocumentProgress(data: DocumentProgressRequest): Promise<DocumentProgressResponse> {
    try {
      this.logger.log(`Document progress notification: ${data.documentId} -> ${data.status}`);

      let extractedData: Record<string, any> | undefined;
      if (data.extractedDataJson) {
        try {
          extractedData = JSON.parse(data.extractedDataJson);
        } catch (error: any) {
          this.logger.warn(`Invalid extractedDataJson for ${data.documentId}: ${error.message}`);
        }
      }

      await this.pubSub.publish(SUBSCRIPTION_EVENTS.documentProgress, {
        ingestionDocumentProgress: {
          documentId: data.documentId,
          documentType: data.documentType || undefined,
          status: data.status,
          message: data.message || undefined,
          error: data.error || undefined,
          ocrRawText: data.ocrRawText || undefined,
          extractedData,
          updatedAt: new Date().toISOString(),
        },
      });

      return { success: true };
    } catch (error: any) {
      this.logger.error(`Error in notifyDocumentProgress: ${error.message}`, error.stack);
      return { success: false };
    }
  }
}
