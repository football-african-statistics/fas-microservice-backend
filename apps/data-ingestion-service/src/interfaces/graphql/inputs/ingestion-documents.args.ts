import { ArgsType, Field, Int } from '@nestjs/graphql';
import { DocumentStatus, DocumentType } from '@domain/enums';
import { PaginationArgs } from '@fas/shared';

@ArgsType()
export class IngestionDocumentsArgs extends PaginationArgs {
  @Field(() => DocumentStatus, { nullable: true })
  status?: DocumentStatus;

  @Field(() => DocumentType, { nullable: true })
  documentType?: DocumentType;

  /** Case-insensitive substring on the original filename. */
  @Field({ nullable: true })
  search?: string;
}
