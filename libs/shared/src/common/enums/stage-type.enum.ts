import { registerEnumType } from '@nestjs/graphql';

export enum StageType {
  ROUND_ROBIN = 'ROUND_ROBIN',
  KNOCKOUT = 'KNOCKOUT',
  GROUP = 'GROUP',
}

// GraphQL name differs from the enum symbol to avoid clashing with the
// `StageType` object type (the stage entity) in competitions-service.
registerEnumType(StageType, {
  name: 'StageFormat',
  description: 'Format of a competition stage',
});
