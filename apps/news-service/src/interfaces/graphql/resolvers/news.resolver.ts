import { Resolver, Query, Args, Mutation, ID, ObjectType, ResolveReference } from '@nestjs/graphql';
import { CommandBus, QueryBus } from '@nestjs/cqrs';
import { UseGuards } from '@nestjs/common';
import { JwtAuthGuard, RolesGuard, Roles, Paginated, CurrentUser } from '@fas/shared';

import { NewsArgs } from '@interfaces/graphql/args/news.args';
import { GetNewsListQuery } from '@application/queries/news/get-news-list.query';
import { GetNewsByIdQuery } from '@application/queries/news/get-news-by-id.query';
import { CreateNewsCommand } from '@application/commands/news/create-news.command';
import { UpdateNewsCommand } from '@application/commands/news/update-news.command';
import { DeleteNewsCommand } from '@application/commands/news/delete-news.command';
import { CreateNewsInput } from '@interfaces/graphql/inputs/create-news.input';
import { UpdateNewsInput } from '@interfaces/graphql/inputs/update-news.input';
import { NewsType } from '@interfaces/graphql/types/news.type';

@ObjectType()
class NewsResponse extends Paginated(NewsType) {}

@Resolver(() => NewsType)
export class NewsResolver {
  constructor(
    private readonly queryBus: QueryBus,
    private readonly commandBus: CommandBus,
  ) {}

  @Query(() => NewsResponse, {
    name: 'news',
    description: 'List news articles with optional filters (category, status, search) + pagination',
  })
  async getNewsList(@Args() args: NewsArgs) {
    return this.queryBus.execute(Object.assign(new GetNewsListQuery(), args));
  }

  @Query(() => NewsType, {
    name: 'newsItem',
    nullable: true,
    description: 'Get a single news article by ID',
  })
  async getNewsItem(@Args('id', { type: () => ID }) id: string) {
    return this.queryBus.execute(new GetNewsByIdQuery(id));
  }

  /**
   * Federation entity resolver: lets other subgraphs return a
   * `{ __typename: 'NewsType', id }` reference and have the gateway hydrate the
   * full article here. Returns null if the id is unknown.
   */
  @ResolveReference()
  async resolveReference(reference: { __typename: string; id: string }) {
    return this.queryBus.execute(new GetNewsByIdQuery(reference.id));
  }

  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('SUPER_ADMIN', 'MEDIA')
  @Mutation(() => NewsType, {
    name: 'newsCreate',
    description: 'Create a news article. Requires SUPER_ADMIN or MEDIA.',
  })
  async newsCreate(@Args('input') input: CreateNewsInput, @CurrentUser() user: { sub: string }) {
    return this.commandBus.execute(new CreateNewsCommand(input, user?.sub));
  }

  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('SUPER_ADMIN', 'MEDIA')
  @Mutation(() => NewsType, {
    name: 'newsUpdate',
    description: 'Update a news article. Requires SUPER_ADMIN or MEDIA.',
  })
  async newsUpdate(@Args('input') input: UpdateNewsInput) {
    return this.commandBus.execute(new UpdateNewsCommand(input));
  }

  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('SUPER_ADMIN', 'MEDIA')
  @Mutation(() => Boolean, {
    name: 'newsDelete',
    description: 'Delete a news article. Requires SUPER_ADMIN or MEDIA.',
  })
  async newsDelete(@Args('id', { type: () => ID }) id: string): Promise<boolean> {
    return this.commandBus.execute(new DeleteNewsCommand(id));
  }
}
