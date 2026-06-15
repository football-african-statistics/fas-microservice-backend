/**
 * Port: Read repository for CQRS query side (MongoDB).
 */
export interface IReadRepository<T> {
  findById(id: string): Promise<T | null>;
  findAll(filter?: Partial<T>): Promise<T[]>;
  findPaginated(
    filter: Partial<T>,
    page: number,
    limit: number,
  ): Promise<{ data: T[]; total: number }>;
}
