import { z } from 'zod';

export const clientIdSchema = z.string().regex(/^[A-Za-z0-9_-]{16,64}$/);

export const messageSchema = z.object({ body: z.string().min(1).max(1000) });

export const REPORT_REASONS = ['Harassment', 'Hate speech', 'Sexual content', 'Spam or scam', 'Threats', 'Underage user', 'Other'] as const;

export const reportSchema = z.object({
  reason: z.enum(REPORT_REASONS),
  details: z.string().trim().max(500).default(''),
  block: z.boolean().default(false),
});

export const adminLoginSchema = z.object({ password: z.string().min(1).max(200) });

export const resolveSchema = z.object({
  action: z.enum(['dismiss', 'resolve', 'ban']),
  hours: z.number().int().min(0).max(8760).default(24), // 0 = permanent (only for action "ban")
  note: z.string().trim().max(300).default(''),
});

export const announcementSchema = z.object({
  title: z.string().trim().min(3).max(100),
  body: z.string().trim().min(3).max(500),
});
