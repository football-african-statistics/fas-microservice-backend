import { registerEnumType } from '@nestjs/graphql';

export enum DataClassification {
  PUBLIC = 'PUBLIC',
  RESTRICTED = 'RESTRICTED',
  CONFIDENTIAL = 'CONFIDENTIAL',
}

registerEnumType(DataClassification, {
  name: 'DataClassification',
  description: 'Data visibility classification for access control',
});
