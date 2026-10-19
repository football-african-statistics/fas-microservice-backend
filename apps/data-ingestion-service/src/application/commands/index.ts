import { UploadDocumentHandler } from './handler/upload-document.handler';
import { ProcessDocumentHandler } from './handler/process-document.handler';
import { ReviewDocumentHandler } from './handler/review-document.handler';
import { RequestMediaUploadHandler } from './handler/request-media-upload.handler';
import { CreateMediaAssetHandler } from './handler/create-media-asset.handler';
import { DeleteMediaAssetHandler } from './handler/delete-media-asset.handler';

export const CommandHandlers = [
  UploadDocumentHandler,
  ProcessDocumentHandler,
  ReviewDocumentHandler,
  RequestMediaUploadHandler,
  CreateMediaAssetHandler,
  DeleteMediaAssetHandler,
];

export { UploadDocumentCommand } from './upload-document.command';
export { ProcessDocumentCommand } from './process-document.command';
export { ReviewDocumentCommand } from './review-document.command';
export { RequestMediaUploadCommand } from './request-media-upload.command';
export { CreateMediaAssetCommand } from './create-media-asset.command';
export { DeleteMediaAssetCommand } from './delete-media-asset.command';
