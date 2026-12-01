import type { Migration } from './index';
import type Database from 'better-sqlite3';

export const migration009: Migration = {
  version: 9,
  name: 'add_project_favorite',
  up: (db: Database.Database) => {
    const columns = db.pragma('table_info(projects)') as { name: string }[];
    if (!columns.some(col => col.name === 'is_favorite')) {
      db.exec(`ALTER TABLE projects ADD COLUMN is_favorite INTEGER NOT NULL DEFAULT 0`);
    }
  },
};
