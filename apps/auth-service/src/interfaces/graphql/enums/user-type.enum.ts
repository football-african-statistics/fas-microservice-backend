import { registerEnumType } from '@nestjs/graphql';

export enum UserType {
  AGENT = 'AGENT',
  COACH = 'COACH',
  PLAYER = 'PLAYER',
  REFEREE = 'REFEREE',
  ACADEMY = 'ACADEMY',
  CLUB = 'CLUB',
}

registerEnumType(UserType, {
  name: 'UserType',
  description: 'User type roles EG: Agent, player, coaches',
});
