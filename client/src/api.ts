import type {
  Application,
  CreateApplicationInput,
  InsightsData,
  ReminderItem,
  Source,
  Status,
  UpdateApplicationInput,
} from './types';

const API_BASE = 'http://localhost:4000/api';

async function handleResponse<T>(res: Response): Promise<T> {
  if (!res.ok) {
    const body = await res.json().catch(() => ({}));
    throw new Error(body.error || `Request failed (${res.status})`);
  }
  return res.json() as Promise<T>;
}

export async function fetchApplications(filters?: {
  status?: Status | 'all';
  source?: Source | 'all';
}): Promise<Application[]> {
  const params = new URLSearchParams();
  if (filters?.status && filters.status !== 'all') params.set('status', filters.status);
  if (filters?.source && filters.source !== 'all') params.set('source', filters.source);

  const query = params.toString() ? `?${params.toString()}` : '';
  const res = await fetch(`${API_BASE}/applications${query}`);
  return handleResponse<Application[]>(res);
}

export async function createApplication(input: CreateApplicationInput): Promise<Application> {
  const res = await fetch(`${API_BASE}/applications`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(input),
  });
  return handleResponse<Application>(res);
}

export async function updateApplication(
  id: number,
  input: UpdateApplicationInput
): Promise<Application> {
  const res = await fetch(`${API_BASE}/applications/${id}`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(input),
  });
  return handleResponse<Application>(res);
}

export async function fetchReminders(): Promise<ReminderItem[]> {
  const res = await fetch(`${API_BASE}/applications/reminders`);
  return handleResponse<ReminderItem[]>(res);
}

export async function fetchInsights(): Promise<InsightsData> {
  const res = await fetch(`${API_BASE}/applications/insights`);
  return handleResponse<InsightsData>(res);
}