import { ObjectType, Field } from '@nestjs/graphql';

@ObjectType()
export class UploadResult {
  @Field() documentId!: string;
  @Field() status!: string;
}
