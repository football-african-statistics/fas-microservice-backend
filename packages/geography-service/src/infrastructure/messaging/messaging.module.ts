import { Module } from '@nestjs/common';
import { BullModule } from '@nestjs/bull';
import { EventPublisher } from './event-publisher';
import { EventConsumer } from './event-consumer';

@Module({
  imports: [BullModule.registerQueue({ name: 'domain-events' })],
  providers: [EventPublisher, EventConsumer],
  exports: [EventPublisher],
})
export class MessagingModule {}
