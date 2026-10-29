import { ObjectType, Field, ID } from '@nestjs/graphql';

/**
 * Evento de cambio de estado de un media asset, emitido en vivo cuando cambia
 * su moderación (APPROVED/REJECTED), su escaneo antivirus (CLEAN/INFECTED) o su
 * transcodificación (READY/FAILED). El cliente se suscribe por ownerType+ownerId
 * (todos los assets de una entidad) y refresca su lista al recibirlo.
 */
@ObjectType()
export class MediaStatusUpdate {
  @Field(() => ID)
  mediaAssetId!: string;

  @Field()
  ownerType!: string;

  @Field()
  ownerId!: string;

  @Field({ nullable: true, description: 'Estado de moderación' })
  status?: string;

  @Field({ nullable: true, description: 'Estado del escaneo antivirus' })
  avStatus?: string;

  @Field({ nullable: true, description: 'Estado de transcodificación HLS' })
  transcodeStatus?: string;

  @Field({ nullable: true })
  kind?: string;

  @Field({ nullable: true })
  message?: string;

  @Field({ nullable: true })
  error?: string;

  @Field({ nullable: true })
  updatedAt?: string;
}
