import { IQueryHandler, QueryHandler } from '@nestjs/cqrs';
import { GetExampleQuery } from '../get-example.query';

/**
 * Query handler: reads from MongoDB (optimized read model).
 */
@QueryHandler(GetExampleQuery)
export class GetExampleHandler implements IQueryHandler<GetExampleQuery> {
  // constructor(private readonly readRepo: IReadRepository<ExampleReadModel>) {}

  async execute(query: GetExampleQuery): Promise<unknown> {
    // return this.readRepo.findById(query.id);
    return { id: query.id, message: 'replace with read model' };
  }
}
