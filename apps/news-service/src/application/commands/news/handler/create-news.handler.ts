import { CommandHandler, ICommandHandler } from '@nestjs/cqrs';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { NewsOrmEntity } from '@infrastructure/persistence/postgres/entities/news.orm-entity';
import { RedisService } from '@infrastructure/persistence/redis/redis.service';
import { NEWS_LIST_INVALIDATE_PATTERN } from '@infrastructure/persistence/redis/news-cache.keys';
import { CreateNewsCommand } from '../create-news.command';

@CommandHandler(CreateNewsCommand)
export class CreateNewsHandler implements ICommandHandler<CreateNewsCommand> {
  constructor(
    @InjectRepository(NewsOrmEntity)
    private readonly repo: Repository<NewsOrmEntity>,
    private readonly cache: RedisService,
  ) {}

  async execute(command: CreateNewsCommand) {
    const { input, authorUserId } = command;
    const entity = this.repo.create({ ...input, authorUserId });
    // Stamp the publication date when an article is created already published.
    if (entity.status === 'PUBLISHED') {
      entity.publishedAt = new Date();
    }
    const saved = await this.repo.save(entity);
    await this.cache.invalidatePattern(NEWS_LIST_INVALIDATE_PATTERN);
    return saved;
  }
}
