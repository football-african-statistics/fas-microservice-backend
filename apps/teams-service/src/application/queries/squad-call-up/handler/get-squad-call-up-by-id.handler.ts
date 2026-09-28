import { IQueryHandler, QueryHandler } from '@nestjs/cqrs';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { GetSquadCallUpByIdQuery } from '../get-squad-call-up-by-id.query';
import { SquadCallUpOrmEntity } from '@infrastructure/persistence/postgres/entities/squad-call-up.orm-entity';

@QueryHandler(GetSquadCallUpByIdQuery)
export class GetSquadCallUpByIdHandler implements IQueryHandler<GetSquadCallUpByIdQuery> {
  constructor(
    @InjectRepository(SquadCallUpOrmEntity)
    private readonly repo: Repository<SquadCallUpOrmEntity>,
  ) {}

  async execute(query: GetSquadCallUpByIdQuery) {
    return this.repo.findOne({ where: { id: query.id }, relations: ['players'] });
  }
}
