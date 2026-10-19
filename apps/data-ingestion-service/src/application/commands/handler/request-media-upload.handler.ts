import { CommandHandler, ICommandHandler } from '@nestjs/cqrs';
import { MediaService } from '@fas/shared';
import { RequestMediaUploadCommand } from '../request-media-upload.command';
import { MediaUploadTicket } from '@interfaces/graphql/types/media-upload-ticket.type';

const UPLOAD_URL_TTL = 300; // 5 min

@CommandHandler(RequestMediaUploadCommand)
export class RequestMediaUploadHandler implements ICommandHandler<
  RequestMediaUploadCommand,
  MediaUploadTicket
> {
  constructor(private readonly mediaService: MediaService) {}

  async execute(command: RequestMediaUploadCommand): Promise<MediaUploadTicket> {
    const { ownerType, ownerId, filename, contentType } = command.input;

    // Carpeta por tipo de dueño e id, p.ej. "media/PLAYER/<uuid>". El bucket es
    // privado; la key resultante se devuelve para persistirla luego con create.
    const folder = `media/${ownerType.toLowerCase()}/${ownerId}`;
    const { uploadUrl, key } = await this.mediaService.getUploadUrl(
      folder,
      filename,
      contentType,
      UPLOAD_URL_TTL,
    );

    return { uploadUrl, key, expiresIn: UPLOAD_URL_TTL };
  }
}
