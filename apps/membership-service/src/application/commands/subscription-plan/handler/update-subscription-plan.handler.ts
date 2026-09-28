import { CommandHandler, ICommandHandler } from '@nestjs/cqrs';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { NotFoundException } from '@nestjs/common';
import { SubscriptionPlanOrmEntity } from '@infrastructure/persistence/postgres/entities/subscription-plan.orm-entity';
import { UpdateSubscriptionPlanCommand } from '../update-subscription-plan.command';

@CommandHandler(UpdateSubscriptionPlanCommand)
export class UpdateSubscriptionPlanHandler implements ICommandHandler<UpdateSubscriptionPlanCommand> {
  constructor(
    @InjectRepository(SubscriptionPlanOrmEntity)
    private readonly repo: Repository<SubscriptionPlanOrmEntity>,
  ) {}

  async execute(command: UpdateSubscriptionPlanCommand) {
    const preload = await this.repo.preload({ ...command.input });
    if (!preload) {
      throw new NotFoundException(`Subscription plan ${command.input.id} not found`);
    }
    return this.repo.save(preload);
  }
}
