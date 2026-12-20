import crypto from 'crypto';
import { NextFunction, Request, Response } from 'express';
import { isProd } from '../config/env';

export const ADMIN_COOKIE = 'admin_sid';
const TTL = 12 * 3600_000;
const sessions = new Map<string, number>(); // sha256(token) -> expiry

const hash = (t: string) => crypto.createHash('sha256').update(t).digest('hex');

export function createAdminSession(res: Response) {
  const token = crypto.randomBytes(32).toString('base64url');
  sessions.set(hash(token), Date.now() + TTL);
  res.cookie(ADMIN_COOKIE, token, { httpOnly: true, sameSite: 'lax', secure: isProd, maxAge: TTL, path: '/' });
}

export function destroyAdminSession(req: Request, res: Response) {
  const t = req.cookies?.[ADMIN_COOKIE];
  if (t) sessions.delete(hash(t));
  res.clearCookie(ADMIN_COOKIE, { path: '/' });
}

export function isAdmin(req: Request) {
  const t = req.cookies?.[ADMIN_COOKIE];
  if (!t) return false;
  const exp = sessions.get(hash(t));
  if (!exp) return false;
  if (exp < Date.now()) { sessions.delete(hash(t)); return false; }
  return true;
}

export function requireAdmin(req: Request, res: Response, next: NextFunction) {
  if (isAdmin(req)) return next();
  res.status(401).json({ error: 'Admin login required.' });
}
