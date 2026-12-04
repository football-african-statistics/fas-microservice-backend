import { RequestMediaUploadInput } from '@interfaces/graphql/inputs/request-media-upload.input';

export class RequestMediaUploadCommand {
  constructor(public readonly input: RequestMediaUploadInput) {}
}
