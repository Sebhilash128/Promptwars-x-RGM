import { createRequire } from 'node:module';
import fs from 'node:fs';
import path from 'node:path';

const require = createRequire(import.meta.url);

export interface SQLiteDatabase {
  exec(sql: string): void;
  prepare(sql: string): {
    run(...params: unknown[]): unknown;
    all(...params: unknown[]): unknown[];
    get(...params: unknown[]): unknown;
  };
  close(): void;
}

export interface DatabaseOptions {
  dbPath?: string;
}

// In-memory database fallback when node:sqlite is not available (e.g. Node < 22.5 / Vercel Serverless)
class MemoryDatabaseFallback implements SQLiteDatabase {
  private rows: Array<{
    id: string;
    user_id: string;
    reel_id: string;
    interaction_type: string;
    timestamp: string;
  }> = [];

  exec(sql: string): void {
    if (sql.includes('DELETE FROM interactions WHERE user_id')) {
      // handled in prepared statement
    } else if (sql.includes('DELETE FROM interactions')) {
      this.rows = [];
    }
  }

  prepare(sql: string) {
    const isInsert = sql.includes('INSERT');
    const isSelectByUser = sql.includes('WHERE user_id = ?');
    const isSelectAll = sql.includes('SELECT') && !isSelectByUser;
    const isDeleteByUser = sql.includes('DELETE') && sql.includes('user_id');

    return {
      run: (...params: unknown[]) => {
        if (isInsert) {
          const [id, user_id, reel_id, interaction_type, timestamp] = params as [
            string,
            string,
            string,
            string,
            string,
          ];
          const existingIdx = this.rows.findIndex((r) => r.id === id);
          const newRow = {
            id,
            user_id,
            reel_id,
            interaction_type,
            timestamp: String(timestamp),
          };
          if (existingIdx >= 0) {
            this.rows[existingIdx] = newRow;
          } else {
            this.rows.push(newRow);
          }
        } else if (isDeleteByUser) {
          const userId = params[0] as string;
          this.rows = this.rows.filter((r) => r.user_id !== userId);
        }
        return {};
      },
      all: (...params: unknown[]) => {
        if (isSelectByUser) {
          const userId = params[0] as string;
          return this.rows
            .filter((r) => r.user_id === userId)
            .sort((a, b) => a.timestamp.localeCompare(b.timestamp))
            .map((r) => ({
              id: r.id,
              userId: r.user_id,
              reelId: r.reel_id,
              interactionType: r.interaction_type,
              timestamp: r.timestamp,
            }));
        }
        if (isSelectAll) {
          return this.rows
            .sort((a, b) => a.timestamp.localeCompare(b.timestamp))
            .map((r) => ({
              id: r.id,
              userId: r.user_id,
              reelId: r.reel_id,
              interactionType: r.interaction_type,
              timestamp: r.timestamp,
            }));
        }
        return [];
      },
      get: (...params: unknown[]) => {
        const results = this.prepare(sql).all(...params);
        return results[0] || null;
      },
    };
  }

  close(): void {
    this.rows = [];
  }
}

let DatabaseSyncClass: (new (path: string) => SQLiteDatabase) | null = null;
try {
  const mod = require('node:sqlite');
  if (mod && mod.DatabaseSync) {
    DatabaseSyncClass = mod.DatabaseSync;
  }
} catch {
  // node:sqlite not natively present in host runtime
}

let dbInstance: SQLiteDatabase | null = null;

/**
 * Initializes and returns the SQLite database instance (or memory fallback).
 */
export function getDatabase(options?: DatabaseOptions): SQLiteDatabase {
  if (dbInstance) {
    return dbInstance;
  }

  const dbPath = options?.dbPath || process.env.SQLITE_DB_PATH || ':memory:';

  if (DatabaseSyncClass) {
    try {
      if (dbPath !== ':memory:') {
        const dir = path.dirname(dbPath);
        if (!fs.existsSync(dir)) {
          fs.mkdirSync(dir, { recursive: true });
        }
      }
      dbInstance = new DatabaseSyncClass(dbPath);
      initSchema(dbInstance);
      return dbInstance;
    } catch {
      // Fall through to memory database
    }
  }

  dbInstance = new MemoryDatabaseFallback();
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
 * Resets or closes the database instance.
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
