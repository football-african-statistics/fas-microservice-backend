import { registerEnumType } from '@nestjs/graphql';

export enum UserType {
  SUPER_ADMIN = 'SUPER_ADMIN',
  CLUB_ADMIN = 'CLUB_ADMIN',
  REFEREE = 'REFEREE',
  COACH = 'COACH',
  PREMIUM = 'PREMIUM',
  PUBLIC = 'PUBLIC',
}

registerEnumType(UserType, {
  name: 'UserType',
  description: 'User roles aligned with FAS permission matrix',
});
