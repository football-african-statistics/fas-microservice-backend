import { Module } from '@nestjs/common';
import { PubsubModule } from '../pubsub/pubsub.module';
import { IngestionNotificationController } from './ingestion-notification.controller';
import { IngestionResolver } from './ingestion.resolver';

@Module({
  imports: [PubsubModule],
  controllers: [IngestionNotificationController],
  providers: [IngestionResolver],
})
export class IngestionModule {}
