import { registerEnumType } from '@nestjs/graphql';

export enum TransferStatus {
  PENDING = 'PENDING',
  APPROVED = 'APPROVED',
  REJECTED = 'REJECTED',
  COMPLETED = 'COMPLETED',
  CANCELLED = 'CANCELLED',
}

registerEnumType(TransferStatus, {
  name: 'TransferStatus',
  description: 'Status of a player transfer',
});
