import { DefaultAzureCredential } from '@azure/identity';
import { Pool, type PoolClient, type QueryResultRow } from 'pg';
import type { AppConfig } from './config';
import type { IDatabaseService, QueryOptions } from './interfaces/IDatabaseService';

const TABLES: Record<string, string> = {
  users: 'users',
  stories: 'stories',
  stages: 'stages',
  artifacts: 'artifacts',
  auditEvents: 'audit_events',
};

const toSnake = (value: string) => value.replace(/[A-Z]/g, (letter) => `_${letter.toLowerCase()}`);
const toCamel = (value: string) =>
  value.replace(/_([a-z])/g, (_, letter: string) => letter.toUpperCase());
const keysToCamel = <T>(row: QueryResultRow): T =>
  Object.fromEntries(Object.entries(row).map(([key, value]) => [toCamel(key), value])) as T;

function tableFor(collection: string): string {
  const table = TABLES[collection];
  if (!table) throw new Error(`Unknown database collection: ${collection}`);
  return table;
}

function quoteColumn(column: string): string {
  const converted = toSnake(column);
  if (!/^[a-z][a-z0-9_]*$/.test(converted)) throw new Error('Invalid database column');
  return `"${converted}"`;
}

export interface PostgresConnectionProvider {
  createPool(): Pool;
}

function requiredConfig(value: string | undefined, name: string): string {
  if (!value) throw new Error(`Missing required environment variable: ${name}`);
  return value;
}

export class LocalPostgresConnectionProvider implements PostgresConnectionProvider {
  constructor(private readonly config: AppConfig) {}

  createPool(): Pool {
    const connectionString = requiredConfig(this.config.databaseUrl, 'DATABASE_URL');
    let url: URL;
    try {
      url = new URL(connectionString);
    } catch {
      throw new Error('DATABASE_URL must be a valid PostgreSQL URL');
    }
    if (!['postgres:', 'postgresql:'].includes(url.protocol)) {
      throw new Error('DATABASE_URL must use the PostgreSQL protocol');
    }
    return new Pool({ connectionString, max: 10, connectionTimeoutMillis: 5000 });
  }
}

export class ManagedIdentityPostgresConnectionProvider implements PostgresConnectionProvider {
  constructor(private readonly config: AppConfig) {}

  createPool(): Pool {
    const host = requiredConfig(this.config.postgresHost, 'POSTGRES_HOST');
    const database = requiredConfig(this.config.postgresDatabase, 'POSTGRES_DATABASE');
    const user = requiredConfig(this.config.postgresUser, 'POSTGRES_USER');
    if (
      !/^[A-Za-z0-9][A-Za-z0-9.-]*\.postgres\.database\.azure\.com$/i.test(host) ||
      host.includes('..')
    ) {
      throw new Error('POSTGRES_HOST must be an Azure Database for PostgreSQL host name');
    }
    if (!/^[A-Za-z0-9_-]{1,63}$/.test(database)) {
      throw new Error('POSTGRES_DATABASE must be a valid database name');
    }
    if (!/^[A-Za-z0-9._@-]{1,128}$/.test(user)) {
      throw new Error('POSTGRES_USER must be a valid managed identity user name');
    }
    if (
      !Number.isInteger(this.config.postgresPort) ||
      this.config.postgresPort < 1 ||
      this.config.postgresPort > 65535
    ) {
      throw new Error('POSTGRES_PORT must be a valid TCP port');
    }
    const credential = new DefaultAzureCredential();
    return new Pool({
      host,
      database,
      user,
      port: this.config.postgresPort,
      ssl: { rejectUnauthorized: true },
      max: 10,
      connectionTimeoutMillis: 5000,
      password: async () => {
        const token = await credential.getToken(
          'https://ossrdbms-aad.database.windows.net/.default',
        );
        if (!token) throw new Error('Managed identity token unavailable');
        return token.token;
      },
    });
  }
}

export class PostgresDatabaseService implements IDatabaseService {
  private readonly pool: Pool;

  constructor(
    pool: Pool,
    private readonly transactionClient?: PoolClient,
  ) {
    this.pool = pool;
  }

  private query(sql: string, values: unknown[] = []) {
    return this.transactionClient
      ? this.transactionClient.query(sql, values)
      : this.pool.query(sql, values);
  }

  async findAll<T>(collection: string, options: QueryOptions = {}): Promise<T[]> {
    const table = tableFor(collection);
    const filters = Object.entries(options.filter ?? {});
    const where = filters
      .map(([key], index) => `${quoteColumn(key)} = $${index + 1}`)
      .join(' AND ');
    const values = filters.map(([, value]) => value);
    let sql = `SELECT * FROM "${table}"${where ? ` WHERE ${where}` : ''}`;
    if (options.orderBy) {
      sql += ` ORDER BY ${quoteColumn(options.orderBy)} ${options.orderDirection === 'desc' ? 'DESC' : 'ASC'}`;
    }
    if (options.limit !== undefined) {
      values.push(options.limit);
      sql += ` LIMIT $${values.length}`;
    }
    if (options.offset !== undefined) {
      values.push(options.offset);
      sql += ` OFFSET $${values.length}`;
    }
    const result = await this.query(sql, values);
    return result.rows.map((row) => keysToCamel<T>(row));
  }

  async findById<T>(collection: string, id: string): Promise<T | null> {
    const result = await this.query(
      `SELECT * FROM "${tableFor(collection)}" WHERE id = $1 LIMIT 1`,
      [id],
    );
    return result.rows[0] ? keysToCamel<T>(result.rows[0]) : null;
  }

  async lockById(collection: string, id: string): Promise<void> {
    if (!this.transactionClient) throw new Error('Row locks require an active transaction');
    await this.transactionClient.query(
      `SELECT id FROM "${tableFor(collection)}" WHERE id = $1 FOR UPDATE`,
      [id],
    );
  }

  async findOne<T>(collection: string, filter: Record<string, unknown>): Promise<T | null> {
    const rows = await this.findAll<T>(collection, { filter, limit: 1 });
    return rows[0] ?? null;
  }

  async create<T>(collection: string, data: T): Promise<T> {
    const record = { ...(data as Record<string, unknown>) };
    delete record.createdAt;
    delete record.updatedAt;
    const entries = Object.entries(record);
    if (!entries.length) throw new Error('Cannot create an empty database record');
    const columns = entries.map(([key]) => quoteColumn(key)).join(', ');
    const placeholders = entries.map((_, index) => `$${index + 1}`).join(', ');
    const values = entries.map(([, value]) => value);
    const result = await this.query(
      `INSERT INTO "${tableFor(collection)}" (${columns}) VALUES (${placeholders}) RETURNING *`,
      values,
    );
    return keysToCamel<T>(result.rows[0]);
  }

  async update<T>(collection: string, id: string, data: Partial<T>): Promise<T | null> {
    const record = { ...(data as Record<string, unknown>) };
    delete record.id;
    delete record.createdAt;
    record.updatedAt = new Date().toISOString();
    const entries = Object.entries(record);
    const values = entries.map(([, value]) => value);
    const set = entries.map(([key], index) => `${quoteColumn(key)} = $${index + 1}`).join(', ');
    const result = await this.query(
      `UPDATE "${tableFor(collection)}" SET ${set} WHERE id = $${values.length + 1} RETURNING *`,
      [...values, id],
    );
    return result.rows[0] ? keysToCamel<T>(result.rows[0]) : null;
  }

  async delete(collection: string, id: string): Promise<boolean> {
    const result = await this.query(`DELETE FROM "${tableFor(collection)}" WHERE id = $1`, [id]);
    return (result.rowCount ?? 0) > 0;
  }

  async count(collection: string, filter: Record<string, unknown> = {}): Promise<number> {
    const filters = Object.entries(filter);
    const where = filters
      .map(([key], index) => `${quoteColumn(key)} = $${index + 1}`)
      .join(' AND ');
    const result = await this.query(
      `SELECT COUNT(*)::int AS count FROM "${tableFor(collection)}"${where ? ` WHERE ${where}` : ''}`,
      filters.map(([, value]) => value),
    );
    return Number(result.rows[0].count);
  }

  async healthCheck(): Promise<boolean> {
    try {
      await this.query('SELECT 1');
      return true;
    } catch {
      return false;
    }
  }

  async transaction<T>(callback: (transaction: IDatabaseService) => Promise<T>): Promise<T> {
    if (this.transactionClient) return callback(this);
    const client = await this.pool.connect();
    try {
      await client.query('BEGIN');
      const transaction = new PostgresDatabaseService(this.pool, client);
      const result = await callback(transaction);
      await client.query('COMMIT');
      return result;
    } catch (error) {
      await client.query('ROLLBACK');
      throw error;
    } finally {
      client.release();
    }
  }
}
