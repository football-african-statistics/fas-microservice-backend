import { registerEnumType } from '@nestjs/graphql';

export enum TransferType {
  PERMANENT = 'PERMANENT',
  LOAN = 'LOAN',
  FREE_AGENT = 'FREE_AGENT',
}

registerEnumType(TransferType, {
  name: 'TransferType',
  description: 'Type of player transfer',
});
