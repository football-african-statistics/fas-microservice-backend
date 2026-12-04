import { ObjectType, Field, Int } from '@nestjs/graphql';

/**
 * Manifest de una variante (rendition) HLS ya reescrito: sus segmentos .ts
 * apuntan a URLs de CloudFront firmadas. El cliente lo convierte en un blob.
 */
@ObjectType()
export class HlsRendition {
  @Field({ description: 'Contenido del manifest .m3u8 de la variante, con .ts firmados' })
  content!: string;
}

/**
 * Paquete HLS autofirmado para reproducción protegida SIN cookies. El cliente:
 *  1. Crea un blob por cada rendition (renditions[i].content).
 *  2. En el manifest maestro, reemplaza cada línea `rendition:<i>` por la blob
 *     URL correspondiente, y crea un blob del maestro.
 *  3. Carga la blob URL del maestro en hls.js.
 * Los segmentos .ts se piden firmados directamente a CloudFront; el MP4 original
 * nunca se expone. Las URLs firmadas expiran a los `expiresIn` segundos.
 */
@ObjectType()
export class HlsPackage {
  @Field({
    description:
      'Manifest maestro .m3u8 reescrito. Las variantes aparecen como ' +
      'marcadores `rendition:<idx>` que el cliente mapea a renditions[idx].',
  })
  master!: string;

  @Field(() => [HlsRendition], { description: 'Manifests de variante con segmentos firmados' })
  renditions!: HlsRendition[];

  @Field(() => Int, { description: 'Segundos de validez de las URLs firmadas' })
  expiresIn!: number;
}
