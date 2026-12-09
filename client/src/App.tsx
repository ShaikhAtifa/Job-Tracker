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
const SOURCES: Source[] = ['portal', 'referral', 'campus', 'other'];

type Tab = 'dashboard' | 'board' | 'insights';

export function App() {
  const [activeTab, setActiveTab] = useState<Tab>('dashboard');
  const [applications, setApplications] = useState<Application[]>([]);
  const [reminders, setReminders] = useState<ReminderItem[]>([]);
  const [insights, setInsights] = useState<InsightsData | null>(null);

  const [statusFilter, setStatusFilter] = useState<Status | 'all'>('all');
  const [sourceFilter, setSourceFilter] = useState<Source | 'all'>('all');

  const [company, setCompany] = useState('');
  const [role, setRole] = useState('');
  const [source, setSource] = useState<Source>('portal');
  const [appliedOn, setAppliedOn] = useState(() => new Date().toISOString().slice(0, 10));
  const [notes, setNotes] = useState('');

  const [noteDrafts, setNoteDrafts] = useState<Record<number, string>>({});
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function loadAll(currentStatus = statusFilter, currentSource = sourceFilter) {
    setLoading(true);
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

      const drafts: Record<number, string> = {};
      for (const app of appsData) {
        drafts[app.id] = app.notes;
      }
      setNoteDrafts(drafts);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load data');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadAll();
  }, [statusFilter, sourceFilter]);

  async function handleCreate(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!company.trim() || !role.trim()) return;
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
      await loadAll();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not create application');
    }
  }

  async function handleStatusChange(id: number, nextStatus: Status) {
    setError(null);
    try {
      await updateApplication(id, { status: nextStatus });
      await loadAll();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not update status');
    }
  }

  async function handleSaveNote(id: number) {
    setError(null);
    try {
      await updateApplication(id, { notes: noteDrafts[id] ?? '' });
      await loadAll();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save note');
    }
  }

  const countForStatus = (st: Status) =>
    insights?.countsByStatus.find((item) => item.status === st)?.count ?? 0;

  return (
    <div className="container">
      <header className="header">
        <div>
          <h1>Job Application Tracker</h1>
          <p className="subtitle">Track applications, catch overdue follow-ups, and see what converts</p>
        </div>
        <nav className="tabs">
          <button
            className={activeTab === 'dashboard' ? 'active' : ''}
            onClick={() => setActiveTab('dashboard')}
          >
            Dashboard ({reminders.length} due)
          </button>
          <button
            className={activeTab === 'board' ? 'active' : ''}
            onClick={() => setActiveTab('board')}
          >
            Applications ({applications.length})
          </button>
          <button
            className={activeTab === 'insights' ? 'active' : ''}
            onClick={() => setActiveTab('insights')}
          >
            Insights
          </button>
        </nav>
      </header>

      {error && <div className="error-banner">{error}</div>}
      {loading && <p className="muted">Syncing with API...</p>}

      {activeTab === 'dashboard' && (
        <section className="stack">
          <div className="stats-grid">
            {STATUSES.map((st) => (
              <div key={st} className="card stat-card">
                <span className="stat-label">{st.toUpperCase()}</span>
                <strong className="stat-value">{countForStatus(st)}</strong>
              </div>
            ))}
          </div>

          <div className="card">
            <h2>Follow up today</h2>
            <p className="muted">
              Overdue if idle &gt; 7 days in <strong>Applied</strong>, or &gt; 3 days in <strong>OA / Interview</strong>.
            </p>
            {reminders.length === 0 ? (
              <p className="empty">No overdue follow-ups right now. You are all caught up.</p>
            ) : (
              <div className="list">
                {reminders.map((item) => (
                  <div key={item.id} className="list-row">
                    <div>
                      <strong>{item.company}</strong> — {item.role}{' '}
                      <span className="badge">{item.status}</span>
                      <div className="muted small">
                        Idle for <strong>{item.days_idle} days</strong> (limit: {item.threshold_days}d) · Source: {item.source}
                      </div>
                    </div>
                    <select
                      aria-label={`Update status for ${item.company}`}
                      value={item.status}
                      onChange={(e) => handleStatusChange(item.id, e.target.value as Status)}
                    >
                      {STATUSES.map((st) => (
                        <option key={st} value={st}>
                          {st}
                        </option>
                      ))}
                    </select>
                  </div>
                ))}
              </div>
            )}
          </div>
        </section>
      )}

      {activeTab === 'board' && (
        <section className="stack">
          <form className="card form-grid" onSubmit={handleCreate}>
            <h2>Add Application</h2>
            <input
              type="text"
              placeholder="Company (e.g. Stripe)"
              value={company}
              onChange={(e) => setCompany(e.target.value)}
              required
            />
            <input
              type="text"
              placeholder="Role (e.g. Backend Engineer)"
              value={role}
              onChange={(e) => setRole(e.target.value)}
              required
            />
            <select value={source} onChange={(e) => setSource(e.target.value as Source)}>
              {SOURCES.map((src) => (
                <option key={src} value={src}>
                  Source: {src}
                </option>
              ))}
            </select>
            <input
              type="date"
              value={appliedOn}
              onChange={(e) => setAppliedOn(e.target.value)}
              required
            />
            <input
              type="text"
              placeholder="Notes (optional, e.g. referral from Alex)"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              className="span-2"
            />
            <button type="submit" className="primary">
              Save Application
            </button>
          </form>

          <div className="card">
            <div className="toolbar">
              <h2>All Applications</h2>
              <div className="filters">
                <select
                  value={statusFilter}
                  onChange={(e) => setStatusFilter(e.target.value as Status | 'all')}
                >
                  <option value="all">All statuses</option>
                  {STATUSES.map((st) => (
                    <option key={st} value={st}>
                      {st}
                    </option>
                  ))}
                </select>
                <select
                  value={sourceFilter}
                  onChange={(e) => setSourceFilter(e.target.value as Source | 'all')}
                >
                  <option value="all">All sources</option>
                  {SOURCES.map((src) => (
                    <option key={src} value={src}>
                      {src}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {applications.length === 0 ? (
              <p className="empty">No applications match the current filter.</p>
            ) : (
              <div className="list">
                {applications.map((app) => (
                  <div key={app.id} className="app-item">
                    <div className="list-row">
                      <div>
                        <strong>{app.company}</strong> — {app.role}
                        <div className="muted small">
                          Source: {app.source} · Applied: {app.applied_on} · Last update: {app.last_status_change}
                        </div>
                      </div>
                      <select
                        value={app.status}
                        onChange={(e) => handleStatusChange(app.id, e.target.value as Status)}
                      >
                        {STATUSES.map((st) => (
                          <option key={st} value={st}>
                            {st}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div className="note-row">
                      <input
                        type="text"
                        placeholder="Add or edit notes..."
                        value={noteDrafts[app.id] ?? ''}
                        onChange={(e) =>
                          setNoteDrafts((prev) => ({ ...prev, [app.id]: e.target.value }))
                        }
                      />
                      <button type="button" onClick={() => handleSaveNote(app.id)}>
                        Save Note
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </section>
      )}

      {activeTab === 'insights' && insights && (
        <section className="stack">
          <div className="card">
            <h2>Average Days to First Response</h2>
            <p className="big-metric">
              {insights.avgDaysToFirstResponse !== null
                ? `${insights.avgDaysToFirstResponse} days`
                : 'Not enough status transitions yet'}
            </p>
          </div>

          <div className="card">
            <h2>Response Rate by Source</h2>
            <p className="muted small">
              Measures applications that moved past &ldquo;applied&rdquo; into OA, Interview, Offer, or Rejected.
            </p>
            <div className="list">
              {insights.responseBySource.map((row) => (
                <div key={row.source} className="list-row">
                  <div>
                    <strong>{row.source}</strong>
                    <div className="muted small">
                      {row.responded_count} of {row.total_applications} moved past applied
                    </div>
                  </div>
                  <strong>{row.response_rate_pct}%</strong>
                </div>
              ))}
            </div>
          </div>
        </section>
      )}
    </div>
  );
}

export default App;