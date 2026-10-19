import { InputType, Field, Int } from '@nestjs/graphql';
import { IsString, IsNotEmpty, IsOptional, IsInt, Min } from 'class-validator';
import { MediaOwnerType } from '@fas/shared';

/**
 * Paso 2 del flujo de subida: tras hacer PUT a la presigned URL, el cliente
 * persiste el asset con la `key` devuelta por mediaAssetRequestUpload.
 * El `kind` se deriva del contentType en el handler; el status inicial es PENDING.
 */
@InputType()
export class CreateMediaAssetInput {
  @Field(() => MediaOwnerType)
  @IsNotEmpty()
  ownerType!: MediaOwnerType;

  @Field()
  @IsString()
  @IsNotEmpty()
  ownerId!: string;

  @Field({ description: 'Clave S3 devuelta por mediaAssetRequestUpload' })
  @IsString()
  @IsNotEmpty()
  s3Key!: string;

  @Field()
  @IsString()
  @IsNotEmpty()
  originalFilename!: string;

  @Field()
  @IsString()
  @IsNotEmpty()
  contentType!: string;

  @Field(() => Int, { nullable: true, description: 'Tamaño en bytes (opcional)' })
  @IsOptional()
  @IsInt()
  @Min(0)
  sizeBytes?: number;

  @Field({ nullable: true })
  @IsOptional()
  @IsString()
  caption?: string;
}
