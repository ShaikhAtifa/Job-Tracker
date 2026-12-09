import { z } from 'zod';

export const SOURCES = ['portal', 'referral', 'campus', 'other'] as const;
export const STATUSES = ['applied', 'oa', 'interview', 'offer', 'rejected'] as const;

export type Source = (typeof SOURCES)[number];
export type Status = (typeof STATUSES)[number];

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

export interface StatusHistory {
  id: number;
  application_id: number;
  from_status: Status | null;
  to_status: Status;
  changed_on: string;
}

export const CreateApplicationSchema = z.object({
  company: z.string().min(1, 'Company name is required').max(100),
  role: z.string().min(1, 'Role is required').max(100),
  source: z.enum(SOURCES).default('portal'),
  status: z.enum(STATUSES).default('applied'),
  applied_on: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Use YYYY-MM-DD format').optional(),
  notes: z.string().max(1000).optional().default(''),
});

export const UpdateApplicationSchema = z.object({
  company: z.string().min(1).max(100).optional(),
  role: z.string().min(1).max(100).optional(),
  source: z.enum(SOURCES).optional(),
  status: z.enum(STATUSES).optional(),
  notes: z.string().max(1000).optional(),
  changed_on: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Use YYYY-MM-DD format').optional(),
});