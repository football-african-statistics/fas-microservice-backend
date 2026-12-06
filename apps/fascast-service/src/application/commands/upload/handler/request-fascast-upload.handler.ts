import { Inject } from '@nestjs/common';
import { CommandHandler, ICommandHandler } from '@nestjs/cqrs';
import { FASCAST_STORAGE, FascastStorage } from '@domain/ports/fascast-storage.interface';
import { assertAllowedContentType } from '@domain/services';
import { RequestFascastUploadCommand } from '../request-fascast-upload.command';

@CommandHandler(RequestFascastUploadCommand)
export class RequestFascastUploadHandler implements ICommandHandler<RequestFascastUploadCommand> {
  constructor(
    @Inject(FASCAST_STORAGE)
    private readonly storage: FascastStorage,
  ) {}

  async execute(command: RequestFascastUploadCommand) {
    assertAllowedContentType(command.kind, command.contentType);
    return this.storage.createUploadUrl(
      command.kind,
      command.ownerId,
      command.filename,
      command.contentType,
    );
  }
}
