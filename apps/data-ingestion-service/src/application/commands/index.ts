import { UploadDocumentHandler } from './handler/upload-document.handler';
import { ProcessDocumentHandler } from './handler/process-document.handler';
import { ReviewDocumentHandler } from './handler/review-document.handler';
import { RequestMediaUploadHandler } from './handler/request-media-upload.handler';
import { CreateMediaAssetHandler } from './handler/create-media-asset.handler';
import { DeleteMediaAssetHandler } from './handler/delete-media-asset.handler';
import { StartTranscodeHandler } from './handler/start-transcode.handler';
import { SyncTranscodeStatusHandler } from './handler/sync-transcode-status.handler';
import { ModerateMediaAssetHandler } from './handler/moderate-media-asset.handler';
import { ReclassifyDocumentHandler } from './handler/reclassify-document.handler';
import { ReopenDocumentHandler } from './handler/reopen-document.handler';

export const CommandHandlers = [
  UploadDocumentHandler,
  ProcessDocumentHandler,
  ReviewDocumentHandler,
  RequestMediaUploadHandler,
  CreateMediaAssetHandler,
  DeleteMediaAssetHandler,
  StartTranscodeHandler,
  SyncTranscodeStatusHandler,
  ModerateMediaAssetHandler,
  ReclassifyDocumentHandler,
  ReopenDocumentHandler,
];

export { UploadDocumentCommand } from './upload-document.command';
export { ProcessDocumentCommand } from './process-document.command';
export { ReviewDocumentCommand } from './review-document.command';
export { RequestMediaUploadCommand } from './request-media-upload.command';
export { CreateMediaAssetCommand } from './create-media-asset.command';
export { DeleteMediaAssetCommand } from './delete-media-asset.command';
export { StartTranscodeCommand } from './start-transcode.command';
export { SyncTranscodeStatusCommand } from './sync-transcode-status.command';
export { ModerateMediaAssetCommand } from './moderate-media-asset.command';
export { ReclassifyDocumentCommand } from './reclassify-document.command';
export { ReopenDocumentCommand } from './reopen-document.command';
