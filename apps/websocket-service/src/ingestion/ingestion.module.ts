import { Module } from '@nestjs/common';
import { SharedModule } from '@fas/shared';
import { PubsubModule } from '../pubsub/pubsub.module';
import { IngestionNotificationController } from './ingestion-notification.controller';
import { IngestionResolver } from './ingestion.resolver';

@Module({
  imports: [PubsubModule, SharedModule.forRoot()],
  controllers: [IngestionNotificationController],
  providers: [IngestionResolver],
})
export class IngestionModule {}
