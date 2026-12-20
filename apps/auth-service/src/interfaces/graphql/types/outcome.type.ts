import { registerEnumType } from '@nestjs/graphql';

export enum OutcomeType {
  SUCCESS = 'SUCCESS',
  DENIED = 'DENIED',
  ERROR = 'ERROR',
}

registerEnumType(OutcomeType, {
  name: 'OutcomeType',
  description: 'Outcome of an audit log entry',
});
