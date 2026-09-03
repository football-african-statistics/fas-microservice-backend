import { IQueryHandler, QueryHandler } from '@nestjs/cqrs';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { GetPlayerByIdQuery } from '../get-player-by-id.query';
import { PlayerOrmEntity } from '@infrastructure/persistence/postgres/entities/player.orm-entity';
import { flattenAttributeScores } from './flatten-attribute-scores';

@QueryHandler(GetPlayerByIdQuery)
export class GetPlayerByIdHandler implements IQueryHandler<GetPlayerByIdQuery> {
  constructor(
    @InjectRepository(PlayerOrmEntity)
    private readonly repo: Repository<PlayerOrmEntity>,
  ) {}

  async execute(query: GetPlayerByIdQuery) {
    const player = await this.repo.findOne({
      where: { id: query.id },
      relations: [
        'team',
        'internationalCaps',
        'achievements',
        'attributeScores',
        'attributeScores.attribute',
      ],
    });
    if (player) {
      flattenAttributeScores(player);
    }
    return player;
  }
}
