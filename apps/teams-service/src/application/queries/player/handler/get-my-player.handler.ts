import { IQueryHandler, QueryHandler } from '@nestjs/cqrs';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { GetMyPlayerQuery } from '../get-my-player.query';
import { PlayerOrmEntity } from '@infrastructure/persistence/postgres/entities/player.orm-entity';
import { flattenAttributeScores } from './flatten-attribute-scores';

@QueryHandler(GetMyPlayerQuery)
export class GetMyPlayerHandler implements IQueryHandler<GetMyPlayerQuery> {
  constructor(
    @InjectRepository(PlayerOrmEntity)
    private readonly repo: Repository<PlayerOrmEntity>,
  ) {}

  async execute(query: GetMyPlayerQuery): Promise<PlayerOrmEntity | null> {
    const player = await this.repo.findOne({
      where: { userId: query.userId },
      relations: [
        'team',
        'internationalCaps',
        'achievements',
        'attributeScores',
        'attributeScores.attribute',
      ],
    });
    if (player) flattenAttributeScores(player);
    return player;
  }
}
