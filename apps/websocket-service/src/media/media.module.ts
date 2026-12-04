import { Module } from '@nestjs/common';
import { PubsubModule } from '../pubsub/pubsub.module';
import { MediaNotificationController } from './media-notification.controller';
import { MediaResolver } from './media.resolver';

@Module({
  imports: [PubsubModule],
  controllers: [MediaNotificationController],
  providers: [MediaResolver],
})
export class MediaModule {}
