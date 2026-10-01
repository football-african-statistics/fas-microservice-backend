import { GetNewsListHandler } from '@application/queries/news/handler/get-news-list.handler';
import { GetNewsByIdHandler } from '@application/queries/news/handler/get-news-by-id.handler';

export const QueryHandlers = [GetNewsListHandler, GetNewsByIdHandler];
