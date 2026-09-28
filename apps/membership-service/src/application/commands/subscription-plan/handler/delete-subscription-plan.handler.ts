import { CommandHandler, ICommandHandler } from '@nestjs/cqrs';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { NotFoundException } from '@nestjs/common';
import { SubscriptionPlanOrmEntity } from '@infrastructure/persistence/postgres/entities/subscription-plan.orm-entity';
import { DeleteSubscriptionPlanCommand } from '../delete-subscription-plan.command';

@CommandHandler(DeleteSubscriptionPlanCommand)
export class DeleteSubscriptionPlanHandler implements ICommandHandler<DeleteSubscriptionPlanCommand> {
  constructor(
    @InjectRepository(SubscriptionPlanOrmEntity)
    private readonly repo: Repository<SubscriptionPlanOrmEntity>,
  ) {}

  async execute(command: DeleteSubscriptionPlanCommand): Promise<boolean> {
    const entity = await this.repo.findOne({ where: { id: command.id } });
    if (!entity) throw new NotFoundException(`Subscription plan ${command.id} not found`);
    await this.repo.remove(entity);
    return true;
  }
}
