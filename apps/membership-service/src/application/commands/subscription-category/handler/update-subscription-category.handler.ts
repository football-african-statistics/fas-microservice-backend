import { CommandHandler, ICommandHandler } from '@nestjs/cqrs';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { NotFoundException } from '@nestjs/common';
import { SubscriptionCategoryOrmEntity } from '@infrastructure/persistence/postgres/entities/subscription-category.orm-entity';
import { UpdateSubscriptionCategoryCommand } from '../update-subscription-category.command';

@CommandHandler(UpdateSubscriptionCategoryCommand)
export class UpdateSubscriptionCategoryHandler implements ICommandHandler<UpdateSubscriptionCategoryCommand> {
  constructor(
    @InjectRepository(SubscriptionCategoryOrmEntity)
    private readonly repo: Repository<SubscriptionCategoryOrmEntity>,
  ) {}

  async execute(command: UpdateSubscriptionCategoryCommand) {
    const preload = await this.repo.preload({ ...command.input });
    if (!preload) {
      throw new NotFoundException(`Subscription category ${command.input.id} not found`);
    }
    return this.repo.save(preload);
  }
}
