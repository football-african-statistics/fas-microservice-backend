import { CommandHandler, ICommandHandler } from '@nestjs/cqrs';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { UserSubscriptionOrmEntity } from '../../../../infrastructure/persistence/postgres/entities/user-subscription.orm-entity';
import { CreateUserSubscriptionCommand } from '../create-user-subscription.command';

@CommandHandler(CreateUserSubscriptionCommand)
export class CreateUserSubscriptionHandler implements ICommandHandler<CreateUserSubscriptionCommand> {
  constructor(
    @InjectRepository(UserSubscriptionOrmEntity)
    private readonly repo: Repository<UserSubscriptionOrmEntity>,
  ) {}

  async execute(command: CreateUserSubscriptionCommand) {
    const entity = this.repo.create({
      userId: command.userId,
      planId: command.planId,
      startDate: command.startDate,
      endDate: command.endDate,
      autoRenew: command.autoRenew ?? true,
      status: 'PENDING_APPROVAL',
    });
    return this.repo.save(entity);
  }
}
