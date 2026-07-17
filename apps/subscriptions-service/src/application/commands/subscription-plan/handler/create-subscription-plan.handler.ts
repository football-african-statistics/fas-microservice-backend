import { CommandHandler, ICommandHandler } from '@nestjs/cqrs';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { SubscriptionPlanOrmEntity } from '../../../../infrastructure/persistence/postgres/entities/subscription-plan.orm-entity';
import { CreateSubscriptionPlanCommand } from '../create-subscription-plan.command';

@CommandHandler(CreateSubscriptionPlanCommand)
export class CreateSubscriptionPlanHandler implements ICommandHandler<CreateSubscriptionPlanCommand> {
  constructor(
    @InjectRepository(SubscriptionPlanOrmEntity)
    private readonly repo: Repository<SubscriptionPlanOrmEntity>,
  ) {}

  async execute(command: CreateSubscriptionPlanCommand) {
    const entity = this.repo.create({
      categoryId: command.categoryId,
      code: command.code,
      name: command.name,
      priceAnnual: command.priceAnnual,
      requiresVerification: command.requiresVerification ?? false,
      hasContactAccess: command.hasContactAccess ?? false,
      hasTransferAccess: command.hasTransferAccess ?? false,
    });
    return this.repo.save(entity);
  }
}
