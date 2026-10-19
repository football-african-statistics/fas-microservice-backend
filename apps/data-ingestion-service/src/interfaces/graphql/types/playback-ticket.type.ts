import { ObjectType, Field, Int } from '@nestjs/graphql';

/** Un par nombre/valor de cookie de CloudFront. */
@ObjectType()
export class SignedCookie {
  @Field()
  name!: string;

  @Field()
  value!: string;
}

/**
 * Ticket de reproducción de un video HLS protegido. El cliente:
 *  1. Setea las `cookies` en el dominio del CDN (CloudFront).
 *  2. Carga el `manifestUrl` (.m3u8) en un reproductor HLS (hls.js / Safari).
 * Las cookies cubren el manifest y todos los segmentos bajo el mismo prefijo,
 * y expiran a los `expiresIn` segundos. Nunca se expone el MP4 original.
 */
@ObjectType()
export class PlaybackTicket {
  @Field({ description: 'URL del manifest HLS (.m3u8) servido por CloudFront' })
  manifestUrl!: string;

  @Field(() => [SignedCookie], {
    description: 'Cookies firmadas de CloudFront a setear antes de reproducir',
  })
  cookies!: SignedCookie[];

  @Field(() => Int, { description: 'Segundos de validez del ticket' })
  expiresIn!: number;
}
