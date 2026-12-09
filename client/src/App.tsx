import { type FormEvent, useEffect, useState } from 'react';
import {
  createApplication,
  fetchApplications,
  fetchInsights,
  fetchReminders,
  updateApplication,
} from './api';
import type { Application, InsightsData, ReminderItem, Source, Status } from './types';
import './App.css';

const STATUSES: Status[] = ['applied', 'oa', 'interview', 'offer', 'rejected'];
const SOURCES: Source[] = ['referral', 'campus', 'portal', 'other'];

const STATUS_LABELS: Record<Status, string> = {
  applied: 'Applied',
  oa: 'OA',
  interview: 'Interview',
  offer: 'Offer',
  rejected: 'Rejected',
};

const SOURCE_LABELS: Record<Source, string> = {
  referral: 'Referral',
  campus: 'Campus',
  portal: 'Job Portal',
  other: 'Other',
};

type View = 'overview' | 'pipeline' | 'insights';

export function App() {
  const [view, setView] = useState<View>('overview');
  const [applications, setApplications] = useState<Application[]>([]);
  const [reminders, setReminders] = useState<ReminderItem[]>([]);
  const [insights, setInsights] = useState<InsightsData | null>(null);

  const [statusFilter, setStatusFilter] = useState<Status | 'all'>('all');
  const [sourceFilter, setSourceFilter] = useState<Source | 'all'>('all');

  const [isComposerOpen, setIsComposerOpen] = useState(false);
  const [company, setCompany] = useState('');
  const [role, setRole] = useState('');
  const [source, setSource] = useState<Source>('referral');
  const [appliedOn, setAppliedOn] = useState(() => new Date().toISOString().slice(0, 10));
  const [notes, setNotes] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const [noteDrafts, setNoteDrafts] = useState<Record<number, string>>({});
  const [savedNoteId, setSavedNoteId] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function syncData(currentStatus = statusFilter, currentSource = sourceFilter) {
    setError(null);
    try {
      const [appsData, remindersData, insightsData] = await Promise.all([
        fetchApplications({ status: currentStatus, source: currentSource }),
        fetchReminders(),
        fetchInsights(),
      ]);
      setApplications(appsData);
      setReminders(remindersData);
      setInsights(insightsData);

      setNoteDrafts((prev) => {
        const next: Record<number, string> = {};
        for (const app of appsData) {
          next[app.id] = prev[app.id] !== undefined ? prev[app.id] : app.notes;
        }
        return next;
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to reach backend API on :4000');
    }
  }

  useEffect(() => {
    syncData();
  }, [statusFilter, sourceFilter]);

  async function handleCreate(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!company.trim() || !role.trim() || submitting) return;

    setSubmitting(true);
    setError(null);
    try {
      await createApplication({
        company: company.trim(),
        role: role.trim(),
        source,
        applied_on: appliedOn,
        notes: notes.trim(),
      });
      setCompany('');
      setRole('');
      setNotes('');
      setIsComposerOpen(false);
      await syncData();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save application');
    } finally {
      setSubmitting(false);
    }
  }

  async function handleStatusChange(id: number, nextStatus: Status) {
    setError(null);
    try {
      await updateApplication(id, { status: nextStatus });
      await syncData();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to update status');
    }
  }

  async function handleSaveNote(id: number) {
    setError(null);
    try {
      await updateApplication(id, { notes: noteDrafts[id] ?? '' });
      setSavedNoteId(id);
      setTimeout(() => setSavedNoteId((curr) => (curr === id ? null : curr)), 1600);
      await syncData();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save note');
    }
  }

  const getStatusCount = (st: Status) =>
    insights?.countsByStatus.find((row) => row.status === st)?.count ?? 0;

  const totalApplications = STATUSES.reduce((acc, st) => acc + getStatusCount(st), 0);

  return (
    <div className="app-shell">
      <header className="topbar">
        <div className="topbar-inner">
          <div className="brand">
            <span className="brand-mark" aria-hidden="true" />
            <div>
              <h1 className="brand-title">Pipeline</h1>
              <p className="brand-sub">Job search &amp; follow-up ledger</p>
            </div>
          </div>

          <nav className="nav-pills" aria-label="Primary navigation">
            <button
              type="button"
              className={`nav-pill ${view === 'overview' ? 'is-active' : ''}`}
              onClick={() => setView('overview')}
            >
              Overview
              {reminders.length > 0 && <span className="nav-counter">{reminders.length}</span>}
            </button>
            <button
              type="button"
              className={`nav-pill ${view === 'pipeline' ? 'is-active' : ''}`}
              onClick={() => setView('pipeline')}
            >
              Applications
              <span className="nav-counter">{totalApplications}</span>
            </button>
            <button
              type="button"
              className={`nav-pill ${view === 'insights' ? 'is-active' : ''}`}
              onClick={() => setView('insights')}
            >
              Insights
            </button>
          </nav>

          <button
            type="button"
            className="btn-primary"
            onClick={() => setIsComposerOpen((open) => !open)}
          >
            {isComposerOpen ? 'Close Form' : '+ Log Application'}
          </button>
        </div>
      </header>

      <main className="main-content">
        {error && (
          <div className="alert-error" role="alert">
            <span>{error}</span>
            <button type="button" className="btn-ghost" onClick={() => syncData()}>
              Retry
            </button>
          </div>
        )}

        {isComposerOpen && (
          <section className="panel composer-panel" aria-label="Add new application">
            <div className="panel-head">
              <div>
                <h2 className="panel-title">Log a new application</h2>
                <p className="panel-desc">
                  Starts in <strong>Applied</strong> and begins tracking follow-up cadence automatically.
                </p>
              </div>
            </div>

            <form className="composer-form" onSubmit={handleCreate}>
              <div className="field">
                <label htmlFor="company-input">Company</label>
                <input
                  id="company-input"
                  type="text"
                  placeholder="e.g. Stripe"
                  value={company}
                  onChange={(e) => setCompany(e.target.value)}
                  required
                />
              </div>

              <div className="field">
                <label htmlFor="role-input">Role</label>
                <input
                  id="role-input"
                  type="text"
                  placeholder="e.g. Backend Engineer"
                  value={role}
                  onChange={(e) => setRole(e.target.value)}
                  required
                />
              </div>

              <div className="field">
                <label htmlFor="source-select">Source</label>
                <select
                  id="source-select"
                  value={source}
                  onChange={(e) => setSource(e.target.value as Source)}
                >
                  {SOURCES.map((src) => (
                    <option key={src} value={src}>
                      {SOURCE_LABELS[src]}
                    </option>
                  ))}
                </select>
              </div>

              <div className="field">
                <label htmlFor="date-input">Date Applied</label>
                <input
                  id="date-input"
                  type="date"
                  value={appliedOn}
                  onChange={(e) => setAppliedOn(e.target.value)}
                  required
                />
              </div>

              <div className="field field-wide">
                <label htmlFor="notes-input">Notes</label>
                <input
                  id="notes-input"
                  type="text"
                  placeholder="Referral contact, OA deadline, or recruiter details..."
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                />
              </div>

              <div className="composer-actions">
                <button
                  type="button"
                  className="btn-secondary"
                  onClick={() => setIsComposerOpen(false)}
                >
                  Cancel
                </button>
                <button type="submit" className="btn-primary" disabled={submitting}>
                  {submitting ? 'Saving...' : 'Save Application'}
                </button>
              </div>
            </form>
          </section>
        )}

        {view === 'overview' && (
          <div className="stack-lg">
            <section className="kpi-strip" aria-label="Status counts">
              {STATUSES.map((st) => (
                <button
                  key={st}
                  type="button"
                  className={`kpi-tile status-${st}`}
                  onClick={() => {
                    setStatusFilter(st);
                    setView('pipeline');
                  }}
                >
                  <span className="kpi-label">{STATUS_LABELS[st]}</span>
                  <span className="kpi-num">{getStatusCount(st)}</span>
                </button>
              ))}
            </section>

            <section className="panel">
              <div className="panel-head">
                <div>
                  <h2 className="panel-title">Follow up today</h2>
                  <p className="panel-desc">
                    Flagged after 7 days in Applied or 3 days in OA / Interview. Updating status resets the timer.
                  </p>
                </div>
                <span className="pill-neutral">{reminders.length} overdue</span>
              </div>

              {reminders.length === 0 ? (
                <div className="empty-state">
                  <p className="empty-title">Nothing overdue right now</p>
                  <p className="empty-copy">
                    Applications that stay idle past their stage window will surface here automatically.
                  </p>
                </div>
              ) : (
                <div className="row-list">
                  {reminders.map((item) => (
                    <div key={item.id} className="row-card">
                      <div className="row-main">
                        <div className="row-title-line">
                          <strong className="company-name">{item.company}</strong>
                          <span className="role-text">{item.role}</span>
                          <span className={`badge badge-${item.status}`}>{STATUS_LABELS[item.status]}</span>
                        </div>
                        <div className="row-meta">
                          <span className="overdue-flag">
                            {item.days_idle}d idle (limit {item.threshold_days}d)
                          </span>
                          <span>·</span>
                          <span>{SOURCE_LABELS[item.source]}</span>
                          <span>·</span>
                          <span>Last changed {item.last_status_change}</span>
                        </div>
                        {item.notes && <p className="row-note-preview">{item.notes}</p>}
                      </div>

                      <div className="row-control">
                        <label className="sr-only" htmlFor={`reminder-status-${item.id}`}>
                          Status for {item.company}
                        </label>
                        <select
                          id={`reminder-status-${item.id}`}
                          className="status-select"
                          value={item.status}
                          onChange={(e) => handleStatusChange(item.id, e.target.value as Status)}
                        >
                          {STATUSES.map((st) => (
                            <option key={st} value={st}>
                              {STATUS_LABELS[st]}
                            </option>
                          ))}
                        </select>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </section>
          </div>
        )}

        {view === 'pipeline' && (
          <section className="panel">
            <div className="panel-head toolbar-wrap">
              <div>
                <h2 className="panel-title">All Applications</h2>
                <p className="panel-desc">Filter by stage or channel, update statuses, and keep running notes.</p>
              </div>

              <div className="filter-group">
                <select
                  aria-label="Filter by status"
                  value={statusFilter}
                  onChange={(e) => setStatusFilter(e.target.value as Status | 'all')}
                >
                  <option value="all">All stages</option>
                  {STATUSES.map((st) => (
                    <option key={st} value={st}>
                      {STATUS_LABELS[st]}
                    </option>
                  ))}
                </select>

                <select
                  aria-label="Filter by source"
                  value={sourceFilter}
                  onChange={(e) => setSourceFilter(e.target.value as Source | 'all')}
                >
                  <option value="all">All sources</option>
                  {SOURCES.map((src) => (
                    <option key={src} value={src}>
                      {SOURCE_LABELS[src]}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {applications.length === 0 ? (
              <div className="empty-state">
                <p className="empty-title">No applications in this view</p>
                <p className="empty-copy">
                  Click <strong>+ Log Application</strong> above to add your first role.
                </p>
              </div>
            ) : (
              <div className="row-list">
                {applications.map((app) => (
                  <article key={app.id} className="row-card row-card-vertical">
                    <div className="row-top">
                      <div className="row-main">
                        <div className="row-title-line">
                          <strong className="company-name">{app.company}</strong>
                          <span className="role-text">{app.role}</span>
                          <span className={`badge badge-${app.status}`}>{STATUS_LABELS[app.status]}</span>
                        </div>
                        <div className="row-meta">
                          <span>{SOURCE_LABELS[app.source]}</span>
                          <span>·</span>
                          <span>Applied {app.applied_on}</span>
                          <span>·</span>
                          <span>Updated {app.last_status_change}</span>
                        </div>
                      </div>

                      <select
                        aria-label={`Change status for ${app.company}`}
                        className="status-select"
                        value={app.status}
                        onChange={(e) => handleStatusChange(app.id, e.target.value as Status)}
                      >
                        {STATUSES.map((st) => (
                          <option key={st} value={st}>
                            {STATUS_LABELS[st]}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div className="note-editor">
                      <input
                        type="text"
                        aria-label={`Notes for ${app.company}`}
                        placeholder="Add interview prep, OA link, or follow-up notes..."
                        value={noteDrafts[app.id] ?? ''}
                        onChange={(e) =>
                          setNoteDrafts((prev) => ({ ...prev, [app.id]: e.target.value }))
                        }
                      />
                      <button
                        type="button"
                        className="btn-secondary"
                        onClick={() => handleSaveNote(app.id)}
                      >
                        {savedNoteId === app.id ? 'Saved' : 'Save Note'}
                      </button>
                    </div>
                  </article>
                ))}
              </div>
            )}
          </section>
        )}

        {view === 'insights' && insights && (
          <div className="stack-lg">
            <section className="insights-top-grid">
              <div className="panel metric-card">
                <span className="eyebrow">AVG. TIME TO FIRST RESPONSE</span>
                <strong className="metric-hero">
                  {insights.avgDaysToFirstResponse !== null
                    ? `${insights.avgDaysToFirstResponse} days`
                    : '—'}
                </strong>
                <p className="panel-desc">
                  {insights.avgDaysToFirstResponse !== null
                    ? 'Measured from applied_on to first status move past Applied.'
                    : 'Move at least one application past Applied to calculate response speed.'}
                </p>
              </div>

              <div className="panel metric-card">
                <span className="eyebrow">TOTAL TRACKED ROLES</span>
                <strong className="metric-hero">{totalApplications}</strong>
                <p className="panel-desc">
                  Across {insights.responseBySource.length} active application channels.
                </p>
              </div>
            </section>

            <section className="panel">
              <div className="panel-head">
                <div>
                  <h2 className="panel-title">Response rate by source</h2>
                  <p className="panel-desc">
                    Percentage of applications that moved past Applied into OA, Interview, Offer, or Rejected.
                  </p>
                </div>
              </div>

              <div className="source-bars">
                {insights.responseBySource.map((row) => (
                  <div key={row.source} className="source-bar-item">
                    <div className="source-bar-head">
                      <div>
                        <strong>{SOURCE_LABELS[row.source]}</strong>
                        <span className="muted-inline">
                          {' '}
                          — {row.responded_count}/{row.total_applications} responded
                        </span>
                      </div>
                      <strong className="pct-readout">{row.response_rate_pct}%</strong>
                    </div>
                    <div className="bar-track" aria-hidden="true">
                      <div
                        className="bar-fill"
                        style={{ width: `${Math.min(100, Math.max(0, row.response_rate_pct))}%` }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            </section>
          </div>
        )}
      </main>
    </div>
  );
}

export default App;