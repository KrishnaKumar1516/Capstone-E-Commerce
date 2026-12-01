import type {
  IDatabaseService,
  QueryOptions,
} from '../../src/services/interfaces/IDatabaseService';

export class MockDatabaseService implements IDatabaseService {
  readonly collections = new Map<string, Map<string, unknown>>();

  constructor(initial: Record<string, unknown[]> = {}) {
    for (const [collection, records] of Object.entries(initial)) {
      this.collections.set(
        collection,
        new Map(
          records.map((record) => {
            const value = record as { id: string };
            return [value.id, { ...value }];
          }),
        ),
      );
    }
  }

  private records(collection: string): Map<string, unknown> {
    let records = this.collections.get(collection);
    if (!records) {
      records = new Map();
      this.collections.set(collection, records);
    }
    return records;
  }

  async findAll<T>(collection: string, options: QueryOptions = {}): Promise<T[]> {
    let values = [...this.records(collection).values()] as T[];
    if (options.filter) {
      values = values.filter((value) =>
        Object.entries(options.filter!).every(
          ([key, expected]) => (value as Record<string, unknown>)[key] === expected,
        ),
      );
    }
    if (options.orderBy) {
      const { orderBy } = options;
      values.sort((left, right) => {
        const a = (left as Record<string, unknown>)[orderBy];
        const b = (right as Record<string, unknown>)[orderBy];
        const result = String(a).localeCompare(String(b));
        return options.orderDirection === 'desc' ? -result : result;
      });
    }
    return values.slice(
      options.offset ?? 0,
      options.limit === undefined ? undefined : (options.offset ?? 0) + options.limit,
    );
  }

  async findById<T>(collection: string, id: string): Promise<T | null> {
    return (this.records(collection).get(id) as T | undefined) ?? null;
  }

  async lockById(_collection: string, _id: string): Promise<void> {}

  async findOne<T>(collection: string, filter: Record<string, unknown>): Promise<T | null> {
    return (await this.findAll<T>(collection, { filter, limit: 1 }))[0] ?? null;
  }

  async create<T>(collection: string, data: T): Promise<T> {
    const record = data as { id: string };
    if (!record.id) throw new Error('Mock records require ids');
    this.records(collection).set(record.id, { ...record });
    return { ...record };
  }

  async update<T>(collection: string, id: string, data: Partial<T>): Promise<T | null> {
    const current = this.records(collection).get(id);
    if (!current) return null;
    const updated = { ...(current as object), ...(data as object) };
    this.records(collection).set(id, updated);
    return updated as T;
  }

  async delete(collection: string, id: string): Promise<boolean> {
    return this.records(collection).delete(id);
  }

  async count(collection: string, filter: Record<string, unknown> = {}): Promise<number> {
    return (await this.findAll(collection, { filter })).length;
  }

  async healthCheck(): Promise<boolean> {
    return true;
  }

  transaction<T>(callback: (transaction: IDatabaseService) => Promise<T>): Promise<T> {
    return callback(this);
  }
}
