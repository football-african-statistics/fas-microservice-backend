import { Test } from '@nestjs/testing';
import { ConfigModule } from '@nestjs/config';
import { AuthoritativeAccessService } from '@fas/shared';
import { NotificationsModule } from './notifications.module';
import { NotificationResolver } from './notification.resolver';
import { SportsNotificationListener } from './sports-notification.listener';
import { NotificationFanoutService } from './services/notification-fanout.service';
import { PUB_SUB } from '../pubsub/pubsub.module';

describe('NotificationsModule', () => {
  it('resolves the notification providers and authoritative access dependency', async () => {
    const access = { isUsable: jest.fn(), getAccess: jest.fn() };
    const moduleRef = await Test.createTestingModule({
      imports: [ConfigModule.forRoot({ isGlobal: true }), NotificationsModule],
    })
      .overrideProvider(PUB_SUB)
      .useValue({ asyncIterator: jest.fn(), publish: jest.fn() })
      .overrideProvider(AuthoritativeAccessService)
      .useValue(access)
      .compile();

    expect(moduleRef.get(NotificationResolver)).toBeInstanceOf(NotificationResolver);
    expect(moduleRef.get(SportsNotificationListener)).toBeInstanceOf(SportsNotificationListener);
    expect(moduleRef.get(NotificationFanoutService)).toBeInstanceOf(NotificationFanoutService);
  });
});
