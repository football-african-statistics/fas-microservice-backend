/**
 * Port: Repository interface (domain contract).
 * Infrastructure adapters implement this interface.
 */
export interface IRepository<T> {
  findById(id: string): Promise<T | null>;
  save(entity: T): Promise<T>;
  delete(id: string): Promise<void>;
}
