import { Server, Socket } from 'socket.io';
import type { Server as HttpServer } from 'http';
import crypto from 'crypto';
import { env, origins } from '../config/env';
import { store, BanRec, ReportRec } from '../services/store';
import { Matchmaker, Session } from '../services/matchmaker';
import { runtime } from '../services/runtime';
import { clientIdSchema, messageSchema, reportSchema } from '../validators';

interface Peer {
  clientId: string;
  socketId: string | null;
  grace?: NodeJS.Timeout;
  msgTimes: number[];
  findTimes: number[];
  reportTimes: number[];
  /** Most recent finished (or running) session, so a report can still be filed after the stranger leaves. */
  last: { session: Session; partnerId: string } | null;
}

const GRACE_MS = 10_000; // survive short network drops without ending the chat

/** Sliding-window limiter on a timestamp array. Returns false when the limit is exceeded. */
function allow(times: number[], windowMs: number, max: number) {
  const now = Date.now();
  while (times.length && now - times[0] > windowMs) times.shift();
  if (times.length >= max) return false;
  times.push(now);
  return true;
}

const sha = (s: string) => crypto.createHash('sha256').update(s).digest('hex').slice(0, 12);
const clean = (s: string) => s.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u200B-\u200F\u202A-\u202E]/g, '').trim();

export function initSockets(httpServer: HttpServer) {
  const io = new Server(httpServer, { cors: { origin: origins }, maxHttpBufferSize: 10_000, pingTimeout: 20_000 });
  const peers = new Map<string, Peer>();
  const mm = new Matchmaker((a, b) => store.isBlocked(a, b), env.REMATCH_COOLDOWN_SECONDS * 1000);
  const connectLog = new Map<string, number[]>();

  const onlineCount = () => [...peers.values()].filter((p) => p.socketId).length;
  const emitTo = (clientId: string, event: string, payload?: unknown) => {
    const sid = peers.get(clientId)?.socketId;
    if (sid) io.to(sid).emit(event, payload);
  };

  let broadcastTimer: NodeJS.Timeout | null = null;
  const broadcastOnline = () => {
    if (broadcastTimer) return;
    broadcastTimer = setTimeout(() => { broadcastTimer = null; io.emit('online', onlineCount()); }, 1000);
  };

  function endSession(clientId: string, reason: 'ended' | 'next' | 'banned' | 'disconnected' | 'blocked') {
    const res = mm.end(clientId);
    if (!res) return false;
    const me = peers.get(clientId);
    const other = peers.get(res.partnerId);
    if (me) me.last = { session: res.session, partnerId: res.partnerId };
    if (other) other.last = { session: res.session, partnerId: clientId };
    emitTo(res.partnerId, 'typing', false);
    emitTo(res.partnerId, 'partner-left', { reason });
    return true;
  }

  function announceMatch(s: Session) {
    store.bump('chats');
    for (const id of [s.a, s.b]) {
      const p = peers.get(id);
      if (p) p.last = null;
      emitTo(id, 'matched', { startedAt: s.startedAt });
    }
  }

  function kick(clientId: string, ban: BanRec) {
    mm.cancel(clientId);
    endSession(clientId, 'banned');
    const sid = peers.get(clientId)?.socketId;
    if (sid) {
      io.to(sid).emit('banned', { reason: ban.reason, until: ban.expiresAt });
      io.sockets.sockets.get(sid)?.disconnect(true);
    }
  }

  // ---------------- connection guard ----------------
  io.use((socket, next) => {
    const ip = socket.handshake.address;
    const times = connectLog.get(ip) ?? [];
    connectLog.set(ip, times);
    if (!allow(times, 60_000, 40)) return next(new Error('rate_limited'));

    const parsed = clientIdSchema.safeParse(socket.handshake.auth?.clientId);
    if (!parsed.success) return next(new Error('bad_client'));
    const ban = store.activeBan(parsed.data);
    if (ban) return next(Object.assign(new Error('banned'), { data: { reason: ban.reason, until: ban.expiresAt } }));
    socket.data.clientId = parsed.data;
    next();
  });

  io.on('connection', (socket: Socket) => {
    const clientId = socket.data.clientId as string;
    let peer = peers.get(clientId);
    if (peer) {
      if (peer.grace) clearTimeout(peer.grace);
      if (peer.socketId && peer.socketId !== socket.id) {
        io.to(peer.socketId).emit('replaced'); // same person opened a second tab
        io.sockets.sockets.get(peer.socketId)?.disconnect(true);
      }
      peer.socketId = socket.id;
    } else {
      peer = { clientId, socketId: socket.id, msgTimes: [], findTimes: [], reportTimes: [], last: null };
      peers.set(clientId, peer);
    }
    const me = peer;

    socket.emit('hello', {
      state: mm.stateOf(clientId),
      canReport: !!me.last,
      online: onlineCount(),
      announcements: store.activeAnnouncements(),
    });
    broadcastOnline();

    socket.on('find', (ack?: (r: unknown) => void) => {
      if (!allow(me.findTimes, 60_000, 15)) return ack?.({ ok: false, error: 'You are searching too fast. Wait a moment.' });
      if (mm.stateOf(clientId) === 'chatting') endSession(clientId, 'next');
      const s = mm.enqueue(clientId);
      if (s) announceMatch(s);
      else socket.emit('searching');
      ack?.({ ok: true, state: mm.stateOf(clientId) });
    });

    socket.on('cancel', (ack?: (r: unknown) => void) => {
      mm.cancel(clientId);
      ack?.({ ok: true });
    });

    socket.on('message', (payload: unknown, ack?: (r: unknown) => void) => {
      const parsed = messageSchema.safeParse(payload);
      if (!parsed.success) return ack?.({ ok: false, error: 'Message must be 1–1000 characters.' });
      const session = mm.sessionOf(clientId);
      const partnerId = mm.partnerOf(clientId);
      if (!session || !partnerId) return ack?.({ ok: false, error: 'You are not in a chat.' });
      if (!allow(me.msgTimes, 5_000, 6)) return ack?.({ ok: false, error: 'Slow down a little.' });
      const body = clean(parsed.data.body);
      if (!body) return ack?.({ ok: false, error: 'Message is empty.' });
      const at = Date.now();
      const id = crypto.randomUUID();
      session.log.push({ from: clientId, body, at });
      if (session.log.length > 40) session.log.shift();
      store.bump('messages');
      emitTo(partnerId, 'typing', false);
      emitTo(partnerId, 'message', { id, body, at });
      ack?.({ ok: true, id, at });
    });

    socket.on('typing', (on: unknown) => {
      const partnerId = mm.partnerOf(clientId);
      if (partnerId) emitTo(partnerId, 'typing', on === true);
    });

    socket.on('end', (ack?: (r: unknown) => void) => {
      mm.cancel(clientId);
      endSession(clientId, 'ended');
      ack?.({ ok: true });
    });

    socket.on('block', (ack?: (r: unknown) => void) => {
      const partnerId = mm.partnerOf(clientId) ?? me.last?.partnerId;
      if (!partnerId) return ack?.({ ok: false, error: 'Nobody to block.' });
      store.addBlock(clientId, partnerId);
      endSession(clientId, 'blocked');
      ack?.({ ok: true });
    });

    socket.on('report', (payload: unknown, ack?: (r: unknown) => void) => {
      const parsed = reportSchema.safeParse(payload);
      if (!parsed.success) return ack?.({ ok: false, error: 'Choose a reason for the report.' });
      const last = me.last ?? (() => {
        const s = mm.sessionOf(clientId);
        const p = mm.partnerOf(clientId);
        return s && p ? { session: s, partnerId: p } : null;
      })();
      if (!last) return ack?.({ ok: false, error: 'There is no conversation to report.' });
      if (!allow(me.reportTimes, 3_600_000, 6)) return ack?.({ ok: false, error: 'Report limit reached. Try again later.' });

      const { session, partnerId } = last;
      const reporterHash = sha(clientId);
      const duplicate = store.data.reports.some((r) => r.reporterHash === reporterHash && r.targetClientId === partnerId && Date.now() - r.at < 600_000);
      if (!duplicate) {
        const rec: ReportRec = {
          id: store.id(), at: Date.now(), reporterHash, targetClientId: partnerId,
          reason: parsed.data.reason, details: clean(parsed.data.details), status: 'OPEN',
          transcript: session.log.map((l) => ({ who: l.from === clientId ? 'reporter' : 'reported', body: l.body, at: l.at })),
        };
        store.data.reports.unshift(rec);
        store.bump('reports');

        // Anti-abuse: 3 different people reporting the same stranger within 24h = automatic 1h timeout.
        const since = Date.now() - 86_400_000;
        const distinct = new Set(store.data.reports.filter((r) => r.targetClientId === partnerId && r.at > since).map((r) => r.reporterHash));
        if (distinct.size >= 3 && !store.activeBan(partnerId)) {
          const ban = store.addBan({ clientId: partnerId, reason: 'Multiple reports from other students', expiresAt: Date.now() + 3_600_000, by: 'auto', reportId: rec.id });
          store.log('auto-ban', `client ${sha(partnerId)} after ${distinct.size} reports`);
          kick(partnerId, ban);
        }
        store.save();
      }
      if (parsed.data.block) {
        store.addBlock(clientId, partnerId);
        endSession(clientId, 'blocked');
      }
      ack?.({ ok: true });
    });

    socket.on('disconnect', () => {
      if (me.socketId !== socket.id) return; // replaced by a newer tab
      me.socketId = null;
      broadcastOnline();
      mm.cancel(clientId);
      me.grace = setTimeout(() => {
        if (me.socketId) return;
        endSession(clientId, 'disconnected');
        peers.delete(clientId);
        broadcastOnline();
      }, GRACE_MS);
    });
  });

  setInterval(() => mm.gc(), 60_000).unref();
  setInterval(() => mm.sweep().forEach(announceMatch), 2_000).unref();

  runtime.kick = kick;
  runtime.stats = () => ({ online: onlineCount(), waiting: mm.waitingCount, activeChats: mm.activeCount });
  runtime.announce = () => io.emit('announcements', store.activeAnnouncements());

  return io;
}
