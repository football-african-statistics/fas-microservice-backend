import { Controller, Inject, Logger } from '@nestjs/common';
import { GrpcMethod } from '@nestjs/microservices';
import { RedisPubSub } from 'graphql-redis-subscriptions';
import { PUB_SUB } from '../pubsub/pubsub.module';
import { MEDIA_SUBSCRIPTION_EVENTS } from './constants/events';
import { MediaStatusResponse } from './interfaces/media-status-response.interface';

export interface MediaStatusRequest {
  mediaAssetId: string;
  ownerType?: string;
  ownerId?: string;
  status?: string;
  avStatus?: string;
  transcodeStatus?: string;
  kind?: string;
  message?: string;
  error?: string;
}

/**
 * Recibe por gRPC los cambios de estado de un media asset (emitidos desde
 * data-ingestion-service) y los publica en Redis PubSub para que el resolver de
 * subscription los entregue en vivo a los clientes suscritos a esa entidad.
 * Mismo patrón que IngestionNotificationController (OCR).
 */
@Controller()
export class MediaNotificationController {
  private readonly logger = new Logger(MediaNotificationController.name);

  constructor(@Inject(PUB_SUB) private readonly pubSub: RedisPubSub) {}

  @GrpcMethod('MediaNotification', 'NotifyMediaStatus')
  async notifyMediaStatus(data: MediaStatusRequest): Promise<MediaStatusResponse> {
    try {
      this.logger.log(
        `Media status: ${data.mediaAssetId} (${data.ownerType}/${data.ownerId}) ` +
          `status=${data.status} av=${data.avStatus} transcode=${data.transcodeStatus}`,
      );

      await this.pubSub.publish(MEDIA_SUBSCRIPTION_EVENTS.mediaStatus, {
        mediaStatusUpdate: {
          mediaAssetId: data.mediaAssetId,
          ownerType: data.ownerType || undefined,
          ownerId: data.ownerId || undefined,
          status: data.status || undefined,
          avStatus: data.avStatus || undefined,
          transcodeStatus: data.transcodeStatus || undefined,
          kind: data.kind || undefined,
          message: data.message || undefined,
          error: data.error || undefined,
          updatedAt: new Date().toISOString(),
        },
      });

      return { success: true };
    } catch (error: any) {
      this.logger.error(`Error in notifyMediaStatus: ${error.message}`, error.stack);
      return { success: false };
    }
  }
}
