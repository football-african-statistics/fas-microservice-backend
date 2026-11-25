import { ArgsType, Field, Int } from '@nestjs/graphql';
import { DocumentStatus } from '@domain/enums';

@ArgsType()
export class IngestionDocumentsArgs {
  @Field(() => DocumentStatus, { nullable: true })
  status?: DocumentStatus;

  @Field(() => Int, { defaultValue: 1 })
  page = 1;

  @Field(() => Int, { defaultValue: 25 })
  limit = 25;
}
