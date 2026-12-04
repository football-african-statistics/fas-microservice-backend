import { Injectable, Scope } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { In, Repository } from 'typeorm';
// `dataloader` is a CommonJS module declared with `export = DataLoader` and no
// `__esModule` flag. A default import (`import DataLoader from 'dataloader'`)
// compiles to `dataloader_1.default`, which is undefined under SWC (no
// esModuleInterop at runtime) → "dataloader_1.default is not a constructor".
// The `import = require(...)` form binds the module's export (the DataLoader
// class itself) directly and compiles to a plain `require` in both tsc and SWC,
// so `DataLoader` is both the runtime constructor and the type.
import DataLoader = require('dataloader');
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
