import { Router } from 'express';
import { requireAdmin } from '../middleware/adminAuth';
import { loginLimiter, validate, wrap } from '../middleware/security';
import { adminLoginSchema, announcementSchema, resolveSchema } from '../validators';
import * as admin from '../controllers/admin';
import { runtime } from '../services/runtime';
import { store } from '../services/store';

const r = Router();

// Public: landing page counters + announcements
r.get('/public/info', (_req, res) => res.json({ online: runtime.stats().online, announcements: store.activeAnnouncements() }));

// Admin
r.post('/admin/login', loginLimiter, validate(adminLoginSchema), wrap(admin.login));
r.post('/admin/logout', wrap(admin.logout));
r.get('/admin/me', wrap(admin.me));

r.use('/admin', requireAdmin);
r.get('/admin/stats', wrap(admin.stats));
r.get('/admin/reports', wrap(admin.listReports));
r.post('/admin/reports/:id/resolve', validate(resolveSchema), wrap(admin.resolveReport));
r.get('/admin/bans', wrap(admin.listBans));
r.post('/admin/bans/:id/lift', wrap(admin.liftBan));
r.get('/admin/announcements', wrap(admin.listAnnouncements));
r.post('/admin/announcements', validate(announcementSchema), wrap(admin.createAnnouncement));
r.post('/admin/announcements/:id/toggle', wrap(admin.toggleAnnouncement));
r.delete('/admin/announcements/:id', wrap(admin.deleteAnnouncement));
r.get('/admin/logs', wrap(admin.listLogs));

export default r;
