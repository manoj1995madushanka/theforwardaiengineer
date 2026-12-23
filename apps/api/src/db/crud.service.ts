import { ConflictException, NotFoundException } from '@nestjs/common';
import {
  type DeepPartial,
  type FindOptionsOrder,
  type FindOptionsWhere,
  type ObjectLiteral,
  QueryFailedError,
  type Repository,
} from 'typeorm';

const camel = (s: string) => s.replace(/_([a-z])/g, (_, c: string) => c.toUpperCase());

/** Admin side of every kind of content. Each service extends this and adds only its public queries. */
export abstract class CrudService<Entity extends ObjectLiteral & { id: string }, Input extends object> {
  constructor(protected readonly repo: Repository<Entity>) {}

  list() {
    return this.repo.find({ order: { updatedAt: 'DESC' } as unknown as FindOptionsOrder<Entity> });
  }

  async get(id: string) {
    const entry = await this.repo.findOneBy({ id } as FindOptionsWhere<Entity>);
    if (!entry) throw new NotFoundException('This entry no longer exists');
    return entry;
  }

  create(input: Input) {
    return this.save(input);
  }

  async update(id: string, input: Input) {
    await this.get(id); // save() would create a missing entry
    return this.save({ ...input, id });
  }

  async remove(id: string) {
    await this.get(id);
    await this.repo.delete(id);
  }

  private async save(values: Input & { id?: string }) {
    try {
      const { id } = await this.repo.save(this.repo.create(values as unknown as DeepPartial<Entity>));
      return await this.get(id);
    } catch (error) {
      const { code, detail } =
        error instanceof QueryFailedError ? (error.driverError as { code?: string; detail?: string }) : {};
      const field = camel(/^Key \((\w+)\)/.exec(detail ?? '')?.[1] ?? '');
      if (code === '23505') throw new ConflictException(`${field}: Already used`);
      if (code === '23503') throw new ConflictException(`${field}: This no longer exists`);
      throw error;
    }
  }
}
