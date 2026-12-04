import { Module } from '@nestjs/common';
import { PubsubModule } from '../pubsub/pubsub.module';
import { StandingsNotificationController } from './standings-notification.controller';
import { StandingsResolver } from './standings.resolver';

@Module({
  imports: [PubsubModule],
  controllers: [StandingsNotificationController],
  providers: [StandingsResolver],
})
export class StandingsModule {}
