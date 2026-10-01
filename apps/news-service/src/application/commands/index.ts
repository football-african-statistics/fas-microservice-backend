import { CreateNewsHandler } from '@application/commands/news/handler/create-news.handler';
import { UpdateNewsHandler } from '@application/commands/news/handler/update-news.handler';
import { DeleteNewsHandler } from '@application/commands/news/handler/delete-news.handler';
import { CreateAutoNewsHandler } from '@application/commands/news/handler/create-auto-news.handler';

export const CommandHandlers = [
  CreateNewsHandler,
  UpdateNewsHandler,
  DeleteNewsHandler,
  CreateAutoNewsHandler,
];
