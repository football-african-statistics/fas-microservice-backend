import { registerEnumType } from '@nestjs/graphql';

export enum PreferredFoot {
  LEFT = 'LEFT',
  RIGHT = 'RIGHT',
  AMBIDEXTROUS = 'AMBIDEXTROUS',
}

registerEnumType(PreferredFoot, {
  name: 'PreferredFoot',
  description: 'Player preferred foot',
});
