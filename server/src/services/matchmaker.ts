export interface LogEntry { from: string; body: string; at: number }
export interface Session { id: string; a: string; b: string; startedAt: number; log: LogEntry[] }

const pairKey = (a: string, b: string) => (a < b ? `${a}|${b}` : `${b}|${a}`);

/**
 * Pure matching logic (no sockets), so it is easy to reason about and test.
 * Guarantees: never matches a client with itself, never pairs blocked clients, skips pairs that
 * were matched recently, and a client can be in at most one place (queue OR one session).
 */
export class Matchmaker {
  private queue: string[] = [];
  private sessions = new Map<string, Session>();
  private byClient = new Map<string, string>();
  private recent = new Map<string, number>();
  private seq = 0;

  constructor(private isBlocked: (a: string, b: string) => boolean, private cooldownMs: number) {}

  stateOf(id: string): 'idle' | 'waiting' | 'chatting' {
    if (this.byClient.has(id)) return 'chatting';
    return this.queue.includes(id) ? 'waiting' : 'idle';
  }

  sessionOf(id: string): Session | null {
    const sid = this.byClient.get(id);
    return sid ? this.sessions.get(sid) ?? null : null;
  }

  partnerOf(id: string): string | null {
    const s = this.sessionOf(id);
    return s ? (s.a === id ? s.b : s.a) : null;
  }

  get waitingCount() { return this.queue.length; }
  get activeCount() { return this.sessions.size; }

  /** Returns a new session if a partner was available, otherwise queues the client. */
  enqueue(id: string): Session | null {
    if (this.byClient.has(id)) return this.sessionOf(id);
    const now = Date.now();
    const idx = this.queue.findIndex((other) => this.compatible(id, other, now));
    if (idx === -1) {
      if (!this.queue.includes(id)) this.queue.push(id);
      return null;
    }
    const [other] = this.queue.splice(idx, 1);
    this.queue = this.queue.filter((q) => q !== id);
    return this.pair(other, id, now);
  }

  /**
   * Re-checks everyone who is waiting. Needed because two people can become compatible without
   * anyone pressing a button (e.g. the re-match cooldown just ran out).
   */
  sweep(): Session[] {
    const made: Session[] = [];
    const now = Date.now();
    for (let i = 0; i < this.queue.length; i++) {
      for (let j = i + 1; j < this.queue.length; j++) {
        if (!this.compatible(this.queue[i], this.queue[j], now)) continue;
        const [a, b] = [this.queue[i], this.queue[j]];
        this.queue = this.queue.filter((q) => q !== a && q !== b);
        made.push(this.pair(a, b, now));
        i = -1; // queue changed, restart the scan
        break;
      }
    }
    return made;
  }

  private compatible(a: string, b: string, now: number) {
    if (a === b || this.isBlocked(a, b)) return false;
    const t = this.recent.get(pairKey(a, b));
    return !(t && now - t < this.cooldownMs);
  }

  private pair(a: string, b: string, now: number): Session {
    const s: Session = { id: `s${++this.seq}-${now.toString(36)}`, a, b, startedAt: now, log: [] };
    this.sessions.set(s.id, s);
    this.byClient.set(a, s.id);
    this.byClient.set(b, s.id);
    this.recent.set(pairKey(a, b), now);
    return s;
  }

  cancel(id: string) {
    this.queue = this.queue.filter((q) => q !== id);
  }

  /** Ends the client's session. Returns the finished session and the other participant. */
  end(id: string): { session: Session; partnerId: string } | null {
    const s = this.sessionOf(id);
    if (!s) return null;
    const partnerId = s.a === id ? s.b : s.a;
    this.sessions.delete(s.id);
    this.byClient.delete(s.a);
    this.byClient.delete(s.b);
    this.recent.set(pairKey(s.a, s.b), Date.now());
    return { session: s, partnerId };
  }

  gc() {
    const now = Date.now();
    for (const [k, t] of this.recent) if (now - t > this.cooldownMs) this.recent.delete(k);
  }
}
