import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { CONFIG } from '../config.js';
import { initSchema } from './schema.js';

let dbInstance: DatabaseSync | null = null;

export function getDb(dbPath: string = CONFIG.DB_PATH): DatabaseSync {
  if (dbInstance) return dbInstance;
  if (dbPath !== ':memory:') {
    fs.mkdirSync(path.dirname(dbPath), { recursive: true });
  }
  const db = new DatabaseSync(dbPath);
  initSchema(db);
  dbInstance = db;
  return db;
}

export function createInMemoryDb(): DatabaseSync {
  const db = new DatabaseSync(':memory:');
  initSchema(db);
  return db;
}

export function resetDbForTests(db: DatabaseSync): void {
  dbInstance = db;
}
