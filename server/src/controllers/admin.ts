import { Request, Response } from 'express';
import { env } from '../config/env';
import { createAdminSession, destroyAdminSession, isAdmin } from '../middleware/adminAuth';
import { safeEqual } from '../middleware/security';
import { dayKey, store } from '../services/store';
import { runtime } from '../services/runtime';

export function login(req: Request, res: Response) {
  if (!safeEqual(req.body.password, env.ADMIN_PASSWORD)) return res.status(401).json({ error: 'Incorrect password.' });
  createAdminSession(res);
  store.log('admin-login');
  res.json({ ok: true });
}

export function logout(req: Request, res: Response) {
  destroyAdminSession(req, res);
  res.json({ ok: true });
}

export const me = (req: Request, res: Response) => res.json({ admin: isAdmin(req) });

export function stats(_req: Request, res: Response) {
  const now = Date.now();
  const d = store.data;
  const today = d.daily[dayKey()] ?? { chats: 0, messages: 0, reports: 0 };
  const series = Array.from({ length: 14 }, (_, i) => {
    const k = dayKey(now - (13 - i) * 86_400_000);
    return { date: k, ...(d.daily[k] ?? { chats: 0, messages: 0, reports: 0 }) };
  });
  res.json({
    live: runtime.stats(),
    today,
    totals: d.totals,
    openReports: d.reports.filter((r) => r.status === 'OPEN').length,
    activeBans: d.bans.filter((b) => !b.liftedAt && (b.expiresAt === null || b.expiresAt > now)).length,
    series,
  });
}

export function listReports(req: Request, res: Response) {
  const status = String(req.query.status ?? 'OPEN');
  const rows = store.data.reports.filter((r) => status === 'ALL' || r.status === status).slice(0, 100);
  const now = Date.now();
  res.json({
    reports: rows.map((r) => ({
      id: r.id, at: r.at, reason: r.reason, details: r.details, status: r.status, resolution: r.resolution ?? null,
      transcript: r.transcript,
      reportsAgainstTarget: store.data.reports.filter((x) => x.targetClientId === r.targetClientId).length,
      targetBanned: !!store.data.bans.find((b) => b.clientId === r.targetClientId && !b.liftedAt && (b.expiresAt === null || b.expiresAt > now)),
    })),
  });
}

export function resolveReport(req: Request, res: Response) {
  const r = store.data.reports.find((x) => x.id === req.params.id);
  if (!r) return res.status(404).json({ error: 'Report not found.' });
  const { action, hours, note } = req.body as { action: 'dismiss' | 'resolve' | 'ban'; hours: number; note: string };
  if (action === 'ban') {
    const existing = store.activeBan(r.targetClientId);
    if (!existing) {
      const ban = store.addBan({ clientId: r.targetClientId, reason: note || r.reason, expiresAt: hours === 0 ? null : Date.now() + hours * 3_600_000, by: 'admin', reportId: r.id });
      runtime.kick(r.targetClientId, ban);
    }
  }
  r.status = action === 'dismiss' ? 'DISMISSED' : 'RESOLVED';
  r.resolution = action === 'ban' ? `Banned ${hours === 0 ? 'permanently' : `for ${hours}h`}${note ? `: ${note}` : ''}` : note || action;
  r.resolvedAt = Date.now();
  store.log(`report-${action}`, `report ${r.id.slice(0, 8)}${action === 'ban' ? ` (${hours === 0 ? 'permanent' : `${hours}h`})` : ''}`);
  store.save();
  res.json({ ok: true });
}

export function listBans(_req: Request, res: Response) {
  const now = Date.now();
  res.json({
    bans: store.data.bans.slice(0, 100).map((b) => ({
      id: b.id, at: b.at, reason: b.reason, by: b.by, expiresAt: b.expiresAt, liftedAt: b.liftedAt ?? null,
      active: !b.liftedAt && (b.expiresAt === null || b.expiresAt > now),
    })),
  });
}

export function liftBan(req: Request, res: Response) {
  const b = store.data.bans.find((x) => x.id === req.params.id);
  if (!b) return res.status(404).json({ error: 'Ban not found.' });
  b.liftedAt = Date.now();
  store.log('ban-lift', `ban ${b.id.slice(0, 8)}`);
  store.save();
  res.json({ ok: true });
}

export const listAnnouncements = (_req: Request, res: Response) => res.json({ announcements: store.data.announcements });

export function createAnnouncement(req: Request, res: Response) {
  const a = { id: store.id(), title: req.body.title as string, body: req.body.body as string, active: true, at: Date.now() };
  store.data.announcements.unshift(a);
  store.log('announcement-create', a.title);
  store.save();
  runtime.announce();
  res.status(201).json({ ok: true });
}

export function toggleAnnouncement(req: Request, res: Response) {
  const a = store.data.announcements.find((x) => x.id === req.params.id);
  if (!a) return res.status(404).json({ error: 'Announcement not found.' });
  a.active = !a.active;
  store.log('announcement-toggle', `${a.title}: ${a.active ? 'shown' : 'hidden'}`);
  store.save();
  runtime.announce();
  res.json({ ok: true });
}

export function deleteAnnouncement(req: Request, res: Response) {
  store.data.announcements = store.data.announcements.filter((x) => x.id !== req.params.id);
  store.log('announcement-delete');
  store.save();
  runtime.announce();
  res.json({ ok: true });
}

export const listLogs = (_req: Request, res: Response) => res.json({ logs: store.data.logs.slice(0, 100) });
