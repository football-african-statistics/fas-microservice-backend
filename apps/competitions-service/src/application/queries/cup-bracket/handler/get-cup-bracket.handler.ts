import { IQueryHandler, QueryHandler } from '@nestjs/cqrs';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { GetCupBracketQuery } from '../get-cup-bracket.query';
import { BracketTieOrmEntity } from '@infrastructure/persistence/postgres/entities/bracket-tie.orm-entity';

/** All ties of a stage's bracket, ordered by round then position. */
@QueryHandler(GetCupBracketQuery)
export class GetCupBracketHandler implements IQueryHandler<GetCupBracketQuery> {
  constructor(
    @InjectRepository(BracketTieOrmEntity)
    private readonly tieRepo: Repository<BracketTieOrmEntity>,
  ) {}

  async execute(query: GetCupBracketQuery) {
    return this.tieRepo.find({
      where: { stageId: query.stageId },
      order: { round: 'ASC', orderInRound: 'ASC' },
    });
  }
}
