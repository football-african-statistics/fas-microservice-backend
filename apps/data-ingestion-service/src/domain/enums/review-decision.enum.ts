import { registerEnumType } from '@nestjs/graphql';

export enum ReviewDecision {
  APPROVED = 'APPROVED',
  REJECTED = 'REJECTED',
}

registerEnumType(ReviewDecision, {
  name: 'ReviewDecision',
  description: 'Decision when reviewing extracted data',
});
