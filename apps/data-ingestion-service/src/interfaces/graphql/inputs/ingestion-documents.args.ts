import { ArgsType, Field, Int } from '@nestjs/graphql';
import { DocumentStatus, DocumentType } from '@domain/enums';

@ArgsType()
export class IngestionDocumentsArgs {
  @Field(() => DocumentStatus, { nullable: true })
  status?: DocumentStatus;

  @Field(() => DocumentType, { nullable: true })
  documentType?: DocumentType;

  /** Case-insensitive substring on the original filename. */
  @Field({ nullable: true })
  search?: string;

  @Field(() => Int, { defaultValue: 1 })
  page = 1;

  @Field(() => Int, { defaultValue: 25 })
  limit = 25;
}
