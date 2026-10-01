import { CommandHandler, ICommandHandler } from '@nestjs/cqrs';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { NewsOrmEntity } from '@infrastructure/persistence/postgres/entities/news.orm-entity';
import { CreateNewsCommand } from '../create-news.command';

@CommandHandler(CreateNewsCommand)
export class CreateNewsHandler implements ICommandHandler<CreateNewsCommand> {
  constructor(
    @InjectRepository(NewsOrmEntity)
    private readonly repo: Repository<NewsOrmEntity>,
  ) {}

  async execute(command: CreateNewsCommand) {
    const { input, authorUserId } = command;
    const entity = this.repo.create({ ...input, authorUserId });
    // Stamp the publication date when an article is created already published.
    if (entity.status === 'PUBLISHED') {
      entity.publishedAt = new Date();
    }
    return this.repo.save(entity);
  }
}
