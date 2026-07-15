import { Injectable, Scope } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { In, Repository } from 'typeorm';
import DataLoader from 'dataloader';
import { ContinentOrmEntity } from '@infrastructure/persistence/postgres/entities/continent.orm-entity';

@Injectable({ scope: Scope.REQUEST })
export class ContinentLoader {
  private readonly loader: DataLoader<string, ContinentOrmEntity | null>;

  constructor(
    @InjectRepository(ContinentOrmEntity)
    private readonly repository: Repository<ContinentOrmEntity>,
  ) {
    this.loader = new DataLoader<string, ContinentOrmEntity | null>(
      async (ids: readonly string[]) => {
        const continents = await this.repository.find({
          where: { id: In([...ids]) },
        });

        const map = new Map(continents.map((c) => [c.id, c]));
        return ids.map((id) => map.get(id) ?? null);
      },
    );
  }

  load(id: string): Promise<ContinentOrmEntity | null> {
    return this.loader.load(id);
  }
}
