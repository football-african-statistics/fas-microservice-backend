import { Module } from '@nestjs/common';
import { PubsubModule } from '../pubsub/pubsub.module';
import { NotificationResolver } from './notification.resolver';
import { SportsNotificationListener } from './sports-notification.listener';
import { NotificationFanoutService } from './services/notification-fanout.service';

@Module({
  imports: [PubsubModule],
  providers: [NotificationResolver, SportsNotificationListener, NotificationFanoutService],
})
export class NotificationsModule {}
