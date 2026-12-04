import { ObjectType, Field, ID, Directive } from '@nestjs/graphql';

@ObjectType({ description: 'A news article (noticia)' })
@Directive('@key(fields: "id")')
export class NewsType {
  @Field(() => ID)
  id!: string;

  @Field({ description: 'Article headline' })
  title!: string;

  @Field({ description: 'URL-friendly slug derived from the title' })
  slug!: string;

  @Field({ nullable: true, description: 'Short teaser shown in listings' })
  summary?: string;

  @Field({ description: 'Full article body (HTML/markdown)' })
  body!: string;

  @Field({ nullable: true, description: 'Cover image URL' })
  coverImageUrl?: string;

  @Field({
    description:
      'Site section: TRANSFER_ZONE | CUP | STATISTICS | NATIONAL_TEAM | RESULTS | CAF | GENERAL',
  })
  category!: string;

  @Field({ description: 'Publication state: DRAFT | PUBLISHED | ARCHIVED' })
  status!: string;

  @Field({
    nullable: true,
    description: 'Kind of linked entity: PLAYER | TEAM | MATCH | COMPETITION',
  })
  relatedEntityType?: string;

  @Field(() => ID, { nullable: true, description: 'UUID of the linked entity' })
  relatedEntityId?: string;

  @Field({ nullable: true, description: 'Cognito sub of the editor who authored the article' })
  authorUserId?: string;

  @Field({ nullable: true, description: 'When the article was published (null while DRAFT)' })
  publishedAt?: Date;

  @Field({ description: 'Creation date' })
  createdAt!: Date;

  @Field({ description: 'Last update date' })
  updatedAt!: Date;
}
