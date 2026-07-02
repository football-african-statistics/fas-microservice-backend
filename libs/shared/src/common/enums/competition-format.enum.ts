import { registerEnumType } from '@nestjs/graphql';

export enum CompetitionFormat {
  ROUND_ROBIN = 'ROUND_ROBIN',
  KNOCKOUT = 'KNOCKOUT',
  HYBRID = 'HYBRID',
}

registerEnumType(CompetitionFormat, {
  name: 'CompetitionFormat',
  description: 'Format type for a football competition',
});
