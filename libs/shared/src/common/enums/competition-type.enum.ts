import { registerEnumType } from '@nestjs/graphql';

export enum CompetitionType {
  LEAGUE = 'LEAGUE',
  CUP = 'CUP',
  HYBRID = 'HYBRID',
}

// GraphQL name differs from the enum symbol to avoid clashing with the
// `CompetitionType` object type (the competition entity) in competitions-service.
registerEnumType(CompetitionType, {
  name: 'CompetitionStructure',
  description: 'Structure of a competition: league, cup or hybrid (groups + knockout)',
});
