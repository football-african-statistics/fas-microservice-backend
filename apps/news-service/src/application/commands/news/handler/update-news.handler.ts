import { CommandHandler, ICommandHandler } from '@nestjs/cqrs';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { NotFoundException } from '@nestjs/common';
import { NewsOrmEntity } from '@infrastructure/persistence/postgres/entities/news.orm-entity';
import { UpdateNewsCommand } from '../update-news.command';

@CommandHandler(UpdateNewsCommand)
export class UpdateNewsHandler implements ICommandHandler<UpdateNewsCommand> {
  constructor(
    @InjectRepository(NewsOrmEntity)
    private readonly repo: Repository<NewsOrmEntity>,
  ) {}

  async execute(command: UpdateNewsCommand) {
    const { input } = command;

    const existing = await this.repo.findOne({ where: { id: input.id } });
    if (!existing) {
      throw new NotFoundException(`News with id: ${input.id} not found`);
    }

    const entity = await this.repo.preload({ ...input });
    if (!entity) {
      throw new NotFoundException(`News with id: ${input.id} not found`);
    }

    // Manage the publication timestamp on status transitions.
    if (entity.status === 'PUBLISHED' && !existing.publishedAt) {
      entity.publishedAt = new Date();
    } else if (entity.status === 'DRAFT') {
      entity.publishedAt = undefined;
    }

    return this.repo.save(entity);
  }
}
