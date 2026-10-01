import { ArgsType, Field } from '@nestjs/graphql';
import { IsOptional, IsIn } from 'class-validator';
import { PaginatedSearchArgs } from '@fas/shared';
import { NEWS_CATEGORIES, NEWS_STATUSES } from '@interfaces/graphql/inputs/create-news.input';

@ArgsType()
export class NewsArgs extends PaginatedSearchArgs {
  @Field({
    nullable: true,
    description:
      'Filter by section: TRANSFER_ZONE | CUP | STATISTICS | NATIONAL_TEAM | RESULTS | CAF | GENERAL',
  })
  @IsOptional()
  @IsIn(NEWS_CATEGORIES as unknown as string[])
  category?: string;

  @Field({ nullable: true, description: 'Filter by state: DRAFT | PUBLISHED | ARCHIVED' })
  @IsOptional()
  @IsIn(NEWS_STATUSES as unknown as string[])
  status?: string;
}
