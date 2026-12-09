import { Router, Request, Response, NextFunction } from 'express';
import {
  listApplications,
  getApplicationById,
  createApplication,
  updateApplication,
  getFollowUpReminders,
  getInsights,
} from '../services/applications.service';
import { SOURCES, STATUSES, Source, Status } from '../types';

const router = Router();

// GET /api/applications?status=applied&source=referral
router.get('/', (req: Request, res: Response, next: NextFunction) => {
  try {
    const statusParam = req.query.status as string | undefined;
    const sourceParam = req.query.source as string | undefined;

    const status = STATUSES.includes(statusParam as Status) ? (statusParam as Status) : undefined;
    const source = SOURCES.includes(sourceParam as Source) ? (sourceParam as Source) : undefined;

    const apps = listApplications({ status, source });
    res.json(apps);
  } catch (err) {
    next(err);
  }
});

// GET /api/applications/reminders
router.get('/reminders', (_req: Request, res: Response, next: NextFunction) => {
  try {
    const reminders = getFollowUpReminders();
    res.json(reminders);
  } catch (err) {
    next(err);
  }
});

// GET /api/applications/insights
router.get('/insights', (_req: Request, res: Response, next: NextFunction) => {
  try {
    const insights = getInsights();
    res.json(insights);
  } catch (err) {
    next(err);
  }
});

// GET /api/applications/:id
router.get('/:id', (req: Request, res: Response, next: NextFunction) => {
  try {
    const id = Number(req.params.id);
    if (Number.isNaN(id)) {
      res.status(400).json({ error: 'Invalid application ID' });
      return;
    }

    const app = getApplicationById(id);
    if (!app) {
      res.status(404).json({ error: 'Application not found' });
      return;
    }

    res.json(app);
  } catch (err) {
    next(err);
  }
});

// POST /api/applications
router.post('/', (req: Request, res: Response, next: NextFunction) => {
  try {
    const created = createApplication(req.body);
    res.status(201).json(created);
  } catch (err) {
    next(err);
  }
});

// PATCH /api/applications/:id
router.patch('/:id', (req: Request, res: Response, next: NextFunction) => {
  try {
    const id = Number(req.params.id);
    if (Number.isNaN(id)) {
      res.status(400).json({ error: 'Invalid application ID' });
      return;
    }

    const updated = updateApplication(id, req.body);
    if (!updated) {
      res.status(404).json({ error: 'Application not found' });
      return;
    }

    res.json(updated);
  } catch (err) {
    next(err);
  }
});

export default router;