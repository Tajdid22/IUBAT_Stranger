import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import { env } from '../config/env';

export interface TranscriptLine { who: 'reporter' | 'reported'; body: string; at: number }
export interface ReportRec {
  id: string; at: number; reporterHash: string; targetClientId: string; reason: string; details: string;
  transcript: TranscriptLine[]; status: 'OPEN' | 'RESOLVED' | 'DISMISSED'; resolution?: string; resolvedAt?: number;
}
export interface BanRec {
  id: string; clientId: string; reason: string; at: number; expiresAt: number | null; by: 'admin' | 'auto'; reportId?: string; liftedAt?: number;
}
export interface AnnRec { id: string; title: string; body: string; active: boolean; at: number }
export interface LogRec { id: string; at: number; action: string; details?: string }
export interface Day { chats: number; messages: number; reports: number }

interface DB {
  reports: ReportRec[]; bans: BanRec[]; announcements: AnnRec[]; logs: LogRec[];
  blocks: Record<string, string[]>; daily: Record<string, Day>; totals: Day;
}

const empty = (): DB => ({ reports: [], bans: [], announcements: [], logs: [], blocks: {}, daily: {}, totals: { chats: 0, messages: 0, reports: 0 } });
const DAY = 86_400_000;
export const dayKey = (t = Date.now()) => new Date(t).toLocaleDateString('en-CA');

/**
 * Tiny JSON-file store. Chat messages are NEVER stored here; only reports (with a short
 * transcript snapshot), bans, announcements, admin logs and anonymous counters.
 */
class Store {
  data: DB;
  private file: string;
  private timer: NodeJS.Timeout | null = null;

  constructor() {
    const dir = path.resolve(env.DATA_DIR);
    fs.mkdirSync(dir, { recursive: true });
    this.file = path.join(dir, 'db.json');
    this.data = empty();
    try {
      this.data = { ...empty(), ...JSON.parse(fs.readFileSync(this.file, 'utf8')) };
    } catch {
      /* first run or unreadable file: start fresh */
    }
  }

  id() { return crypto.randomUUID(); }

  save() {
    if (this.timer) return;
    this.timer = setTimeout(() => { this.timer = null; this.flush(); }, 400);
  }

  flush() {
    if (this.timer) { clearTimeout(this.timer); this.timer = null; }
    const tmp = `${this.file}.tmp`;
    fs.writeFileSync(tmp, JSON.stringify(this.data));
    fs.renameSync(tmp, this.file);
  }

  bump(field: keyof Day, n = 1) {
    const k = dayKey();
    const d = (this.data.daily[k] ??= { chats: 0, messages: 0, reports: 0 });
    d[field] += n;
    this.data.totals[field] += n;
    this.save();
  }

  log(action: string, details?: string) {
    this.data.logs.unshift({ id: this.id(), at: Date.now(), action, details });
    if (this.data.logs.length > 500) this.data.logs.length = 500;
    this.save();
  }

  activeBan(clientId: string): BanRec | undefined {
    const now = Date.now();
    return this.data.bans.find((b) => b.clientId === clientId && !b.liftedAt && (b.expiresAt === null || b.expiresAt > now));
  }

  addBan(b: Omit<BanRec, 'id' | 'at'>): BanRec {
    const rec: BanRec = { id: this.id(), at: Date.now(), ...b };
    this.data.bans.unshift(rec);
    this.save();
    return rec;
  }

  isBlocked(a: string, b: string) {
    return !!(this.data.blocks[a]?.includes(b) || this.data.blocks[b]?.includes(a));
  }

  addBlock(by: string, target: string) {
    const list = (this.data.blocks[by] ??= []);
    if (!list.includes(target)) list.push(target);
    if (list.length > 200) list.shift();
    this.save();
  }

  activeAnnouncements() {
    return this.data.announcements.filter((a) => a.active).slice(0, 3).map(({ id, title, body }) => ({ id, title, body }));
  }

  /** Privacy-conscious retention. */
  prune() {
    const now = Date.now();
    const cutoff = now - env.REPORT_RETENTION_DAYS * DAY;
    // Closed reports expire after the retention period; open ones are kept twice as long.
    this.data.reports = this.data.reports.filter((r) => (r.status === 'OPEN' ? r.at > cutoff - env.REPORT_RETENTION_DAYS * DAY : (r.resolvedAt ?? r.at) > cutoff));
    // Bans stay in history for 30 days after they end.
    this.data.bans = this.data.bans.filter((b) => {
      const endedAt = b.liftedAt ?? (b.expiresAt !== null && b.expiresAt < now ? b.expiresAt : null);
      return endedAt === null || endedAt > now - 30 * DAY;
    });
    for (const k of Object.keys(this.data.daily)) if (new Date(k).getTime() < now - 60 * DAY) delete this.data.daily[k];
    this.save();
  }
}

export const store = new Store();
