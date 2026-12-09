import Database from 'better-sqlite3';
import path from 'path';

const dbPath = path.resolve(__dirname, '../../job-tracker.db');
const db = new Database(dbPath);

db.pragma('journal_mode = WAL');
db.pragma('foreign_keys = ON');

export function initDb(): void {
  db.exec(`
    CREATE TABLE IF NOT EXISTS applications (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      company TEXT NOT NULL,
      role TEXT NOT NULL,
      source TEXT NOT NULL CHECK(source IN ('portal', 'referral', 'campus', 'other')),
      status TEXT NOT NULL CHECK(status IN ('applied', 'oa', 'interview', 'offer', 'rejected')),
      applied_on TEXT NOT NULL,
      last_status_change TEXT NOT NULL,
      notes TEXT DEFAULT ''
    );

    CREATE TABLE IF NOT EXISTS status_history (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      application_id INTEGER NOT NULL,
      from_status TEXT,
      to_status TEXT NOT NULL CHECK(to_status IN ('applied', 'oa', 'interview', 'offer', 'rejected')),
      changed_on TEXT NOT NULL,
      FOREIGN KEY (application_id) REFERENCES applications(id) ON DELETE CASCADE
    );

    CREATE INDEX IF NOT EXISTS idx_applications_status ON applications(status);
    CREATE INDEX IF NOT EXISTS idx_history_app_id ON status_history(application_id);
  `);
}

export default db;