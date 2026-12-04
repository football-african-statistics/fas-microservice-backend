import { IQueryHandler, QueryHandler } from '@nestjs/cqrs';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { GetStageByIdQuery } from '../get-stage-by-id.query';
import { StageOrmEntity } from '@infrastructure/persistence/postgres/entities/stage.orm-entity';

@QueryHandler(GetStageByIdQuery)
export class GetStageByIdHandler implements IQueryHandler<GetStageByIdQuery> {
  constructor(
    @InjectRepository(StageOrmEntity)
    private readonly repo: Repository<StageOrmEntity>,
  ) {}

  async execute(query: GetStageByIdQuery) {
    return this.repo.findOne({ where: { id: query.id } });
  }
}
