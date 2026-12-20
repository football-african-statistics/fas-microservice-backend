import { Module } from '@nestjs/common';
import { SharedModule } from '@fas/shared';
import { PubsubModule } from '../pubsub/pubsub.module';
import { NotificationResolver } from './notification.resolver';
import { SportsNotificationListener } from './sports-notification.listener';
import { NotificationFanoutService } from './services/notification-fanout.service';

@Module({
  imports: [SharedModule.forRoot(), PubsubModule],
  providers: [NotificationResolver, SportsNotificationListener, NotificationFanoutService],
})
export class NotificationsModule {}
