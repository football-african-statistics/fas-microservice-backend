import { ObjectType, Field } from '@nestjs/graphql';

/**
 * "Ticket" de subida directa a S3. El cliente hace un PUT del archivo contra
 * `uploadUrl` (presigned, corta duración) y luego llama a `mediaAssetCreate`
 * con la `key` devuelta para persistir el asset asociado a su entidad.
 */
@ObjectType()
export class MediaUploadTicket {
  @Field({ description: 'URL presigned para hacer PUT del archivo directo a S3' })
  uploadUrl!: string;

  @Field({ description: 'Clave S3 definitiva; pásala a mediaAssetCreate tras subir' })
  key!: string;

  @Field({ description: 'Segundos hasta que expira uploadUrl' })
  expiresIn!: number;
}
