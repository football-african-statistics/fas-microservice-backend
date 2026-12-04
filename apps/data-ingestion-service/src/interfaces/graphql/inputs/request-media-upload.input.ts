import { InputType, Field } from '@nestjs/graphql';
import { IsString, IsNotEmpty, Matches } from 'class-validator';
import { MediaOwnerType } from '@fas/shared';

/**
 * Paso 1 del flujo de subida: solicitar una URL presigned.
 * Devuelve un MediaUploadTicket (uploadUrl + key). No persiste nada todavía.
 */
@InputType()
export class RequestMediaUploadInput {
  @Field(() => MediaOwnerType, { description: 'Tipo de entidad dueña' })
  @IsNotEmpty()
  ownerType!: MediaOwnerType;

  @Field({ description: 'ID de la entidad dueña' })
  @IsString()
  @IsNotEmpty()
  ownerId!: string;

  @Field({ description: 'Nombre de archivo original (p.ej. "foto.jpg")' })
  @IsString()
  @IsNotEmpty()
  filename!: string;

  @Field({ description: 'MIME type (image/jpeg, video/mp4, ...)' })
  @IsString()
  @Matches(/^[-\w.]+\/[-\w.+]+$/, { message: 'contentType debe ser un MIME type válido' })
  contentType!: string;
}
