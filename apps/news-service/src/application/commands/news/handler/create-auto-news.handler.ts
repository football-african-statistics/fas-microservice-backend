import { CommandHandler, ICommandHandler } from '@nestjs/cqrs';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Logger } from '@nestjs/common';
import { NewsOrmEntity } from '@infrastructure/persistence/postgres/entities/news.orm-entity';
import { CreateAutoNewsCommand } from '../create-auto-news.command';

@CommandHandler(CreateAutoNewsCommand)
export class CreateAutoNewsHandler implements ICommandHandler<CreateAutoNewsCommand> {
  private readonly logger = new Logger(CreateAutoNewsHandler.name);

  constructor(
    @InjectRepository(NewsOrmEntity)
    private readonly repo: Repository<NewsOrmEntity>,
  ) {}

  async execute(command: CreateAutoNewsCommand) {
    const { data } = command;

    // De-duplicate: if a DRAFT already exists for the same related entity and
    // category, skip (the same event may be delivered more than once, and a
    // match can emit several goals that would otherwise pile up identical
    // result drafts). Scorer news are keyed by minute in the title, so those
    // are naturally distinct.
    if (data.relatedEntityId) {
      const existing = await this.repo.findOne({
        where: {
          relatedEntityId: data.relatedEntityId,
          category: data.category,
          status: 'DRAFT',
          title: data.title,
        },
      });
      if (existing) {
        this.logger.debug(`Auto-news already drafted for ${data.relatedEntityId} (${data.title})`);
        return existing;
      }
    }

    const entity = this.repo.create({
      title: data.title,
      body: data.body,
      summary: data.summary,
      category: data.category,
      relatedEntityType: data.relatedEntityType,
      relatedEntityId: data.relatedEntityId,
      // Auto-generated articles ALWAYS start as DRAFT: a human editor reviews
      // and publishes them (admin approval flow).
      status: 'DRAFT',
    });
    const saved = await this.repo.save(entity);
    // No cache invalidation needed: auto-news are DRAFT, and only the PUBLISHED
    // feed is cached. The cache refreshes when an editor publishes (newsUpdate).
    this.logger.log(`Auto-drafted news "${saved.title}" (${saved.category}) [${saved.id}]`);
    return saved;
  }
}
