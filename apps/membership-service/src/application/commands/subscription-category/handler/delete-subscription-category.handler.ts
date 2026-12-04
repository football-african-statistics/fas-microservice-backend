import { CommandHandler, ICommandHandler } from '@nestjs/cqrs';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { NotFoundException, BadRequestException } from '@nestjs/common';
import { SubscriptionCategoryOrmEntity } from '@infrastructure/persistence/postgres/entities/subscription-category.orm-entity';
import { SubscriptionPlanOrmEntity } from '@infrastructure/persistence/postgres/entities/subscription-plan.orm-entity';
import { DeleteSubscriptionCategoryCommand } from '../delete-subscription-category.command';

@CommandHandler(DeleteSubscriptionCategoryCommand)
export class DeleteSubscriptionCategoryHandler implements ICommandHandler<DeleteSubscriptionCategoryCommand> {
  constructor(
    @InjectRepository(SubscriptionCategoryOrmEntity)
    private readonly repo: Repository<SubscriptionCategoryOrmEntity>,
    @InjectRepository(SubscriptionPlanOrmEntity)
    private readonly planRepo: Repository<SubscriptionPlanOrmEntity>,
  ) {}

  async execute(command: DeleteSubscriptionCategoryCommand): Promise<boolean> {
    const entity = await this.repo.findOne({ where: { id: command.id } });
    if (!entity) throw new NotFoundException(`Subscription category ${command.id} not found`);

    // Guard against orphaning plans: a category with plans cannot be removed.
    const planCount = await this.planRepo.count({ where: { categoryId: command.id } });
    if (planCount > 0) {
      throw new BadRequestException(
        `Cannot delete category ${command.id}: ${planCount} plan(s) still reference it`,
      );
    }

    await this.repo.remove(entity);
    return true;
  }
}
