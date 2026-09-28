import { IQueryHandler, QueryHandler } from '@nestjs/cqrs';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { GetMyRefereeQuery } from '../get-my-referee.query';
import { RefereeOrmEntity } from '@infrastructure/persistence/postgres/entities/referee.orm-entity';

@QueryHandler(GetMyRefereeQuery)
export class GetMyRefereeHandler implements IQueryHandler<GetMyRefereeQuery> {
  constructor(
    @InjectRepository(RefereeOrmEntity)
    private readonly repo: Repository<RefereeOrmEntity>,
  ) {}

  async execute(query: GetMyRefereeQuery): Promise<RefereeOrmEntity | null> {
    return this.repo.findOne({ where: { userId: query.userId } });
  }
}
