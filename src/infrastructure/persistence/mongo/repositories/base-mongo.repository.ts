import { Model } from 'mongoose';
import { IReadRepository } from '@domain/repositories/read-repository.interface';

/**
 * Base MongoDB repository adapter for read models.
 */
export abstract class BaseMongoReadRepository<T> implements IReadRepository<T> {
  constructor(protected readonly model: Model<T>) {}

  async findById(id: string): Promise<T | null> {
    return this.model.findById(id).lean().exec() as Promise<T | null>;
  }

  async findAll(filter?: Partial<T>): Promise<T[]> {
    return this.model
      .find(filter || {})
      .lean()
      .exec() as Promise<T[]>;
  }

  async findPaginated(
    filter: Partial<T>,
    page: number,
    limit: number,
  ): Promise<{ data: T[]; total: number }> {
    const skip = (page - 1) * limit;
    const [data, total] = await Promise.all([
      this.model.find(filter).skip(skip).limit(limit).lean().exec(),
      this.model.countDocuments(filter).exec(),
    ]);
    return { data: data as T[], total };
  }
}
