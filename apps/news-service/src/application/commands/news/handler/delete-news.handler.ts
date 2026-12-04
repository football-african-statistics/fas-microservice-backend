import { CommandHandler, ICommandHandler } from '@nestjs/cqrs';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { NotFoundException } from '@nestjs/common';
import { NewsOrmEntity } from '@infrastructure/persistence/postgres/entities/news.orm-entity';
import { RedisService } from '@infrastructure/persistence/redis/redis.service';
import { NEWS_LIST_INVALIDATE_PATTERN } from '@infrastructure/persistence/redis/news-cache.keys';
import { DeleteNewsCommand } from '../delete-news.command';

@CommandHandler(DeleteNewsCommand)
export class DeleteNewsHandler implements ICommandHandler<DeleteNewsCommand> {
  constructor(
    @InjectRepository(NewsOrmEntity)
    private readonly repo: Repository<NewsOrmEntity>,
    private readonly cache: RedisService,
  ) {}

  async execute(command: DeleteNewsCommand) {
    const entity = await this.repo.findOne({ where: { id: command.id } });
    if (!entity) throw new NotFoundException(`News ${command.id} not found`);
    await this.repo.remove(entity);
    await this.cache.invalidatePattern(NEWS_LIST_INVALIDATE_PATTERN);
    return true;
  }
}
