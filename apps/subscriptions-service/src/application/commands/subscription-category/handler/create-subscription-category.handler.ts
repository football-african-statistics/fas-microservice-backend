import { CommandHandler, ICommandHandler } from '@nestjs/cqrs';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { SubscriptionCategoryOrmEntity } from '../../../../infrastructure/persistence/postgres/entities/subscription-category.orm-entity';
import { CreateSubscriptionCategoryCommand } from '../create-subscription-category.command';

@CommandHandler(CreateSubscriptionCategoryCommand)
export class CreateSubscriptionCategoryHandler implements ICommandHandler<CreateSubscriptionCategoryCommand> {
  constructor(
    @InjectRepository(SubscriptionCategoryOrmEntity)
    private readonly repo: Repository<SubscriptionCategoryOrmEntity>,
  ) {}

  async execute(command: CreateSubscriptionCategoryCommand) {
    const entity = this.repo.create({ ...command.input });
    return this.repo.save(entity);
  }
}
