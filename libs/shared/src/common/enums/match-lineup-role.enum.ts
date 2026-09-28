import { registerEnumType } from '@nestjs/graphql';

export enum MatchLineupRole {
  STARTER = 'STARTER',
  SUBSTITUTE = 'SUBSTITUTE',
}

registerEnumType(MatchLineupRole, {
  name: 'MatchLineupRole',
  description: 'Role of a player in a match lineup',
});
