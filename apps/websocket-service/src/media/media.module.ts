import { Module } from '@nestjs/common';
import { SharedModule } from '@fas/shared';
import { PubsubModule } from '../pubsub/pubsub.module';
import { MediaNotificationController } from './media-notification.controller';
import { MediaResolver } from './media.resolver';

@Module({
  imports: [PubsubModule, SharedModule.forRoot()],
  controllers: [MediaNotificationController],
  providers: [MediaResolver],
})
export class MediaModule {}
