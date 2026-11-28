import { registerEnumType } from '@nestjs/graphql';

export enum DocumentType {
  PLAYER_CV = 'PLAYER_CV',
  SQUAD_LIST = 'SQUAD_LIST',
  MATCH_SHEET = 'MATCH_SHEET',
  TRANSFER_DOC = 'TRANSFER_DOC',
  COACH_PROFILE = 'COACH_PROFILE',
  REFEREE_PROFILE = 'REFEREE_PROFILE',
  REFEREE_APPOINTMENT = 'REFEREE_APPOINTMENT',
  REFEREE_LIST = 'REFEREE_LIST',
  REFEREE_EVALUATION = 'REFEREE_EVALUATION',
  /** Image/document whose type could not be inferred from its name; LLM decides. */
  UNCLASSIFIED = 'UNCLASSIFIED',
}

registerEnumType(DocumentType, {
  name: 'DocumentType',
  description: 'Type of document being ingested via OCR pipeline',
});
