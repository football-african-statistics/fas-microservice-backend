import { IQueryHandler, QueryHandler } from '@nestjs/cqrs';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { GetSquadCallUpsQuery } from '../get-squad-call-ups.query';
import { SquadCallUpOrmEntity } from '@infrastructure/persistence/postgres/entities/squad-call-up.orm-entity';

@QueryHandler(GetSquadCallUpsQuery)
export class GetSquadCallUpsHandler implements IQueryHandler<GetSquadCallUpsQuery> {
  constructor(
    @InjectRepository(SquadCallUpOrmEntity)
    private readonly repo: Repository<SquadCallUpOrmEntity>,
  ) {}

  async execute(query: GetSquadCallUpsQuery) {
    return this.repo.find({
      where: query.publishedOnly
        ? { teamId: query.teamId, status: 'PUBLISHED' }
        : { teamId: query.teamId },
      relations: ['players'],
      order: { createdAt: 'DESC' },
    });
  }
}
