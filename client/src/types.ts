export type Source = 'portal' | 'referral' | 'campus' | 'other';
export type Status = 'applied' | 'oa' | 'interview' | 'offer' | 'rejected';

export interface Application {
  id: number;
  company: string;
  role: string;
  source: Source;
  status: Status;
  applied_on: string;
  last_status_change: string;
  notes: string;
}

export interface ReminderItem extends Application {
  days_idle: number;
  threshold_days: number;
}

export interface InsightsData {
  countsByStatus: Array<{ status: Status; count: number }>;
  responseBySource: Array<{
    source: Source;
    total_applications: number;
    responded_count: number;
    response_rate_pct: number;
  }>;
  avgDaysToFirstResponse: number | null;
}

export interface CreateApplicationInput {
  company: string;
  role: string;
  source: Source;
  status?: Status;
  applied_on?: string;
  notes?: string;
}

export interface UpdateApplicationInput {
  company?: string;
  role?: string;
  source?: Source;
  status?: Status;
  notes?: string;
}