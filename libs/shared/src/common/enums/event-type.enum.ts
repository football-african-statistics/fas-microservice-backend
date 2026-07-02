import { registerEnumType } from '@nestjs/graphql';

export enum EventType {
  GOAL = 'GOAL',
  YELLOW_CARD = 'YELLOW_CARD',
  RED_CARD = 'RED_CARD',
  SUBSTITUTION = 'SUBSTITUTION',
}

registerEnumType(EventType, {
  name: 'EventType',
  description: 'Type of event occurring during a match',
});
