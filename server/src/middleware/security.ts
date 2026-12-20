import crypto from 'crypto';
import rateLimit from 'express-rate-limit';
import { NextFunction, Request, Response } from 'express';
import { ZodError, ZodSchema } from 'zod';
import { origins } from '../config/env';

const base = { standardHeaders: true, legacyHeaders: false } as const;
export const globalLimiter = rateLimit({ ...base, windowMs: 60_000, limit: 300 });
export const loginLimiter = rateLimit({ ...base, windowMs: 15 * 60_000, limit: 10, message: { error: 'Too many login attempts. Try again in 15 minutes.' } });

export function validate<T>(schema: ZodSchema<T>) {
  return (req: Request, res: Response, next: NextFunction) => {
    const r = schema.safeParse(req.body);
    if (!r.success) return res.status(400).json({ error: r.error.issues[0]?.message ?? 'Invalid input' });
    req.body = r.data;
    next();
  };
}

export const wrap = (fn: (req: Request, res: Response) => unknown | Promise<unknown>) => (req: Request, res: Response, next: NextFunction) => {
  Promise.resolve(fn(req, res)).catch(next);
};

/** Reject cross-site state-changing requests (defence in depth next to SameSite cookies and CORS). */
export function originCheck(req: Request, res: Response, next: NextFunction) {
  if (['GET', 'HEAD', 'OPTIONS'].includes(req.method)) return next();
  const origin = req.headers.origin;
  if (origin && !origins.includes(origin)) return res.status(403).json({ error: 'Bad origin.' });
  next();
}

export function errorHandler(err: unknown, _req: Request, res: Response, _next: NextFunction) {
  if (err instanceof ZodError) return res.status(400).json({ error: err.issues[0]?.message ?? 'Invalid input' });
  console.error(err);
  res.status(500).json({ error: 'Something went wrong.' });
}

export const safeEqual = (a: string, b: string) => {
  const ha = crypto.createHash('sha256').update(a).digest();
  const hb = crypto.createHash('sha256').update(b).digest();
  return crypto.timingSafeEqual(ha, hb);
};
