import db from '../db';
import {
  Application,
  Status,
  Source,
  CreateApplicationSchema,
  UpdateApplicationSchema,
} from '../types';

function todayIsoDate(): string {
  return new Date().toISOString().slice(0, 10);
}

function daysBetween(startIso: string, endIso: string): number {
  const start = new Date(`${startIso}T00:00:00Z`).getTime();
  const end = new Date(`${endIso}T00:00:00Z`).getTime();
  return Math.floor((end - start) / (1000 * 60 * 60 * 24));
}

export function listApplications(filters?: { status?: Status; source?: Source }): Application[] {
  const conditions: string[] = [];
  const params: string[] = [];

  if (filters?.status) {
    conditions.push('status = ?');
    params.push(filters.status);
  }
  if (filters?.source) {
    conditions.push('source = ?');
    params.push(filters.source);
  }

  const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
  const stmt = db.prepare(
    `SELECT * FROM applications ${whereClause} ORDER BY last_status_change DESC, id DESC`
  );
  return stmt.all(...params) as Application[];
}

export function getApplicationById(id: number): Application | undefined {
  return db.prepare('SELECT * FROM applications WHERE id = ?').get(id) as Application | undefined;
}

export function createApplication(rawInput: unknown): Application {
  const parsed = CreateApplicationSchema.parse(rawInput);
  const appliedOn = parsed.applied_on ?? todayIsoDate();

  const createTx = db.transaction(() => {
    const insertApp = db.prepare(`
      INSERT INTO applications (company, role, source, status, applied_on, last_status_change, notes)
      VALUES (?, ?, ?, ?, ?, ?, ?)
    `);

    const info = insertApp.run(
      parsed.company.trim(),
      parsed.role.trim(),
      parsed.source,
      parsed.status,
      appliedOn,
      appliedOn,
      parsed.notes.trim()
    );

    const appId = Number(info.lastInsertRowid);

    db.prepare(`
      INSERT INTO status_history (application_id, from_status, to_status, changed_on)
      VALUES (?, ?, ?, ?)
    `).run(appId, null, parsed.status, appliedOn);

    return db.prepare('SELECT * FROM applications WHERE id = ?').get(appId) as Application;
  });

  return createTx();
}

export function updateApplication(id: number, rawInput: unknown): Application | null {
  const parsed = UpdateApplicationSchema.parse(rawInput);
  const existing = getApplicationById(id);
  if (!existing) return null;

  const changedOn = parsed.changed_on ?? todayIsoDate();
  const nextCompany = parsed.company ? parsed.company.trim() : existing.company;
  const nextRole = parsed.role ? parsed.role.trim() : existing.role;
  const nextSource = parsed.source ?? existing.source;
  const nextStatus = parsed.status ?? existing.status;
  const nextNotes = parsed.notes !== undefined ? parsed.notes.trim() : existing.notes;
  const statusChanged = nextStatus !== existing.status;
  const nextLastStatusChange = statusChanged ? changedOn : existing.last_status_change;

  const updateTx = db.transaction(() => {
    db.prepare(`
      UPDATE applications
      SET company = ?, role = ?, source = ?, status = ?, last_status_change = ?, notes = ?
      WHERE id = ?
    `).run(nextCompany, nextRole, nextSource, nextStatus, nextLastStatusChange, nextNotes, id);

    if (statusChanged) {
      db.prepare(`
        INSERT INTO status_history (application_id, from_status, to_status, changed_on)
        VALUES (?, ?, ?, ?)
      `).run(id, existing.status, nextStatus, changedOn);
    }

    return db.prepare('SELECT * FROM applications WHERE id = ?').get(id) as Application;
  });

  return updateTx();
}

export function getFollowUpReminders(
  asOfDate = todayIsoDate()
): Array<Application & { days_idle: number; threshold_days: number }> {
  const activeApps = db
    .prepare(`SELECT * FROM applications WHERE status IN ('applied', 'oa', 'interview')`)
    .all() as Application[];

  return activeApps
    .map((app) => {
      const threshold = app.status === 'applied' ? 7 : 3;
      const idleDays = daysBetween(app.last_status_change, asOfDate);
      return { ...app, days_idle: idleDays, threshold_days: threshold };
    })
    .filter((item) => item.days_idle > item.threshold_days)
    .sort((a, b) => b.days_idle - a.days_idle);
}

export function getInsights() {
  const countsByStatus = db
    .prepare(`SELECT status, COUNT(*) AS count FROM applications GROUP BY status`)
    .all() as Array<{ status: Status; count: number }>;

  const responseBySource = db
    .prepare(`
      SELECT
        a.source,
        COUNT(*) AS total_applications,
        SUM(CASE WHEN EXISTS (
          SELECT 1 FROM status_history sh
          WHERE sh.application_id = a.id AND sh.to_status != 'applied'
        ) THEN 1 ELSE 0 END) AS responded_count
      FROM applications a
      GROUP BY a.source
    `)
    .all() as Array<{ source: Source; total_applications: number; responded_count: number }>;

  const firstResponses = db
    .prepare(`
      SELECT
        a.applied_on,
        MIN(sh.changed_on) AS first_response_on
      FROM applications a
      JOIN status_history sh ON sh.application_id = a.id
      WHERE sh.to_status != 'applied'
      GROUP BY a.id
    `)
    .all() as Array<{ applied_on: string; first_response_on: string }>;

  const avgDaysToFirstResponse =
    firstResponses.length > 0
      ? Number(
          (
            firstResponses.reduce(
              (sum, row) => sum + Math.max(0, daysBetween(row.applied_on, row.first_response_on)),
              0
            ) / firstResponses.length
          ).toFixed(1)
        )
      : null;

  return {
    countsByStatus,
    responseBySource: responseBySource.map((row) => ({
      ...row,
      response_rate_pct:
        row.total_applications > 0
          ? Number(((row.responded_count / row.total_applications) * 100).toFixed(1))
          : 0,
    })),
    avgDaysToFirstResponse,
  };
}