import { createRequire } from 'node:module';
import fs from 'node:fs';
import path from 'node:path';

const require = createRequire(import.meta.url);
// Load node:sqlite safely across tsx, vitest, and native node
const { DatabaseSync } = require('node:sqlite') as {
  DatabaseSync: new (path: string) => {
    exec(sql: string): void;
    prepare(sql: string): {
      run(...params: unknown[]): unknown;
      all(...params: unknown[]): unknown[];
      get(...params: unknown[]): unknown;
    };
    close(): void;
  };
};

export type SQLiteDatabase = InstanceType<typeof DatabaseSync>;

export interface DatabaseOptions {
  dbPath?: string;
}

let dbInstance: SQLiteDatabase | null = null;

/**
 * Initializes and returns the SQLite database instance.
 */
export function getDatabase(options?: DatabaseOptions): SQLiteDatabase {
  if (dbInstance) {
    return dbInstance;
  }

  const dbPath = options?.dbPath || process.env.SQLITE_DB_PATH || ':memory:';

  if (dbPath !== ':memory:') {
    const dir = path.dirname(dbPath);
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }
  }

  dbInstance = new DatabaseSync(dbPath);
  initSchema(dbInstance);

  return dbInstance;
}

/**
 * Creates the required interaction storage tables and indexes.
 */
export function initSchema(db: SQLiteDatabase): void {
  db.exec(`
    CREATE TABLE IF NOT EXISTS interactions (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL,
      reel_id TEXT NOT NULL,
      interaction_type TEXT NOT NULL,
      timestamp TEXT NOT NULL
    );
    CREATE INDEX IF NOT EXISTS idx_interactions_user_id ON interactions(user_id);
    CREATE INDEX IF NOT EXISTS idx_interactions_timestamp ON interactions(timestamp);
  `);
}

/**
 * Resets or closes the database instance (useful for test isolation).
 */
export function resetDatabase(dbPath = ':memory:'): SQLiteDatabase {
  if (dbInstance) {
    try {
      dbInstance.close();
    } catch {
      // Ignore if already closed
    }
    dbInstance = null;
  }
  return getDatabase({ dbPath });
}
