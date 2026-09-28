import { registerEnumType } from '@nestjs/graphql';

export enum TeamGender {
  MASCULINE = 'MASCULINE',
  FEMININE = 'FEMININE',
  MIXED = 'MIXED',
}

registerEnumType(TeamGender, {
  name: 'TeamGender',
  description: 'Gender category of a team',
});
