import { drizzle, type NodePgDatabase } from 'drizzle-orm/node-postgres';
import { Pool } from 'pg';
import * as schema from './schema.ts';
import { createInMemoryDrizzleDb } from './mock.ts';

declare global {
  var _postgresPool: Pool | undefined;
}

const hasCloudSqlConfig = Boolean(process.env.SQL_HOST && process.env.SQL_DB_NAME);

export const createPool = () => {
  if (!hasCloudSqlConfig) {
    return undefined;
  }
  if (!global._postgresPool) {
    global._postgresPool = new Pool({
      host: process.env.SQL_HOST,
      user: process.env.SQL_USER,
      password: process.env.SQL_PASSWORD,
      database: process.env.SQL_DB_NAME,
      max: 10,
      connectionTimeoutMillis: 15000,
    });

    global._postgresPool.on('error', (err) => {
      console.error('Unexpected error on idle SQL pool client:', err);
    });
  }
  return global._postgresPool;
};

export const pool = createPool();

let dbInstance: NodePgDatabase<typeof schema>;
if (pool) {
  try {
    dbInstance = drizzle(pool, { schema });
  } catch {
    console.warn('[AI Studio] Database not connected — using in-memory mock');
    dbInstance = createInMemoryDrizzleDb() as unknown as NodePgDatabase<typeof schema>;
  }
} else {
  console.warn('[AI Studio] SQL_HOST not set — using in-memory mock database');
  dbInstance = createInMemoryDrizzleDb() as unknown as NodePgDatabase<typeof schema>;
}

export const db = dbInstance;
