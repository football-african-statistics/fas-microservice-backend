import { CommandHandler, ICommandHandler } from '@nestjs/cqrs';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { AcademyOrmEntity } from '@infrastructure/persistence/postgres/entities/academy.orm-entity';
import { DeleteAcademyCommand } from '../delete-academy.command';

@CommandHandler(DeleteAcademyCommand)
export class DeleteAcademyHandler implements ICommandHandler<DeleteAcademyCommand> {
  constructor(
    @InjectRepository(AcademyOrmEntity)
    private readonly repo: Repository<AcademyOrmEntity>,
  ) {}

  async execute(command: DeleteAcademyCommand) {
    const result = await this.repo.delete({ id: command.id });
    return (result.affected ?? 0) > 0;
  }
}
