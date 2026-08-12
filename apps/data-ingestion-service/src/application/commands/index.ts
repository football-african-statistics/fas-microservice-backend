import { UploadDocumentHandler } from './handler/upload-document.handler';
import { ProcessDocumentHandler } from './handler/process-document.handler';
import { ReviewDocumentHandler } from './handler/review-document.handler';

export const CommandHandlers = [
  UploadDocumentHandler,
  ProcessDocumentHandler,
  ReviewDocumentHandler,
];

export { UploadDocumentCommand } from './upload-document.command';
export { ProcessDocumentCommand } from './process-document.command';
export { ReviewDocumentCommand } from './review-document.command';
