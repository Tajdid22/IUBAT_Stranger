/**
 * End-to-end smoke test. Starts its own server on port 4100 with a temporary data folder.
 * Run:  npm run test:smoke
 */
import { spawn } from 'child_process';
import fs from 'fs';
import os from 'os';
import path from 'path';
import { io, Socket } from 'socket.io-client';

const PORT = 4100;
const URL = `http://localhost:${PORT}`;
const ADMIN_PW = 'smoke-test-admin-pw';
let failed = 0;
const ok = (cond: unknown, name: string) => { console.log(`${cond ? '  PASS' : '  FAIL'}  ${name}`); if (!cond) failed++; };
const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));
const id = () => `test-${Math.random().toString(36).slice(2)}${Math.random().toString(36).slice(2)}`.slice(0, 30);

function client(clientId: string): Promise<Socket> {
  return new Promise((resolve, reject) => {
    const s = io(URL, { auth: { clientId }, transports: ['websocket'], reconnection: false });
    s.on('hello', () => resolve(s));
    s.on('connect_error', (e: any) => reject(Object.assign(e, { data: e.data })));
  });
}
const once = <T = any>(s: Socket, ev: string, ms = 2500) =>
  new Promise<T>((res, rej) => { const t = setTimeout(() => rej(new Error(`timeout waiting for ${ev}`)), ms); s.once(ev, (d: T) => { clearTimeout(t); res(d); }); });
const emit = <T = any>(s: Socket, ev: string, payload?: unknown) =>
  new Promise<T>((res) => {
    const t = setTimeout(() => res({ ok: false, error: `no ack for ${ev}` } as T), 3000);
    const done = (r: T) => { clearTimeout(t); res(r); };
    if (payload === undefined) s.emit(ev, done); else s.emit(ev, payload, done);
  });

async function main() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'stranger-'));
  const srv = spawn(path.resolve('node_modules/.bin/tsx'), ['src/index.ts'], {
    detached: true,
    env: { ...process.env, PORT: String(PORT), ADMIN_PASSWORD: ADMIN_PW, DATA_DIR: dir, CLIENT_ORIGIN: 'http://localhost:5173', REMATCH_COOLDOWN_SECONDS: '3' },
    stdio: ['ignore', 'pipe', 'inherit'],
  });
  await new Promise<void>((res, rej) => { srv.stdout!.on('data', (d) => String(d).includes('running') && res()); setTimeout(() => rej(new Error('server did not start')), 20000); });

  try {
    console.log('Matching & chat');
    const A = id(), B = id(), C = id();
    const a = await client(A), b = await client(B);
    const mb = once(b, 'matched');
    ok((await emit(a, 'find')).ok, 'A starts searching');
    const ma = once(a, 'matched');
    ok((await emit(b, 'find')).ok, 'B starts searching');
    await Promise.all([ma, mb]);
    ok(true, 'A and B are matched');

    const got = once(b, 'message');
    const typ = once(b, 'typing');
    a.emit('typing', true);
    ok((await typ) === true, 'typing indicator reaches partner');
    const sent = await emit(a, 'message', { body: 'hello <b>there</b>' });
    ok(sent.ok && sent.id, 'message accepted');
    ok((await got).body === 'hello <b>there</b>', 'partner receives message text unchanged (React escapes on render)');
    ok(!(await emit(a, 'message', { body: '' })).ok, 'empty message rejected');
    ok(!(await emit(a, 'message', { body: 'x'.repeat(1001) })).ok, '1001-char message rejected');

    console.log('Rate limiting');
    let limited = false;
    for (let i = 0; i < 10; i++) if (!(await emit(a, 'message', { body: `spam ${i}` })).ok) limited = true;
    ok(limited, 'message flood is rate limited');

    console.log('Duplicate sessions');
    const dup = await client(A);
    ok(true, 'second tab with same id connects');
    await wait(300);
    ok(!a.connected, 'older tab is disconnected');
    dup.disconnect();

    console.log('Leaving & rematch cooldown');
    const X = id(), Y = id();
    const x = await client(X), y = await client(Y);
    const mx = once(x, 'matched'); const my = once(y, 'matched');
    await emit(x, 'find'); await emit(y, 'find');
    await Promise.all([mx, my]);
    const leftP = once(y, 'partner-left');
    await emit(x, 'end');
    ok((await leftP).reason === 'ended', 'partner is told when the stranger ends the chat');
    ok(!(await emit(x, 'message', { body: 'hi' })).ok, 'cannot send after chat ended');
    await emit(x, 'find'); await emit(y, 'find');
    let rematched = false;
    x.once('matched', () => { rematched = true; });
    await wait(1200);
    ok(!rematched, 'same pair is NOT re-matched during the cooldown');
    const late = await Promise.race([once(x, 'matched', 6000).then(() => true), wait(6000).then(() => false)]);
    ok(late, 'same pair is matched automatically once the cooldown has passed');
    x.disconnect(); y.disconnect();

    const c = await client(C);
    ok(true, 'third user connects');
    c.disconnect();

    console.log('Report, block, auto-ban');
    const reports: Socket[] = [];
    const target = id();
    const t = await client(target);
    for (let i = 0; i < 3; i++) {
      const r = await client(id());
      reports.push(r);
      const m1 = once(t, 'matched'); const m2 = once(r, 'matched');
      await emit(t, 'find'); await emit(r, 'find');
      await Promise.all([m1, m2]);
      await emit(t, 'message', { body: `offensive ${i}` });
      await wait(50);
      const res = await emit(r, 'report', { reason: 'Harassment', details: 'test', block: true });
      ok(res.ok, `report #${i + 1} accepted`);
      await wait(200);
    }
    await wait(300);
    ok(!t.connected, 'target was auto-banned and disconnected after 3 reports');
    let bannedErr: any = null;
    try { await client(target); } catch (e) { bannedErr = e; }
    ok(bannedErr?.message === 'banned', 'banned client cannot reconnect');
    ok(!(await emit(reports[0], 'report', { reason: 'nope' })).ok, 'invalid report reason rejected');

    console.log('Admin API');
    const noAuth = await fetch(`${URL}/api/admin/stats`);
    ok(noAuth.status === 401, 'admin stats require login');
    const bad = await fetch(`${URL}/api/admin/login`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ password: 'wrong' }) });
    ok(bad.status === 401, 'wrong admin password rejected');
    const good = await fetch(`${URL}/api/admin/login`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ password: ADMIN_PW }) });
    ok(good.ok, 'correct admin password accepted');
    const cookie = (good.headers.get('set-cookie') ?? '').split(';')[0];
    const H = { Cookie: cookie, 'Content-Type': 'application/json' };
    const stats = await (await fetch(`${URL}/api/admin/stats`, { headers: H })).json();
    ok(stats.today.reports >= 3 && stats.totals.chats >= 3, 'stats count chats and reports');
    ok(stats.activeBans >= 1, 'stats show the auto-ban');
    const rep = await (await fetch(`${URL}/api/admin/reports`, { headers: H })).json();
    ok(rep.reports.length >= 3 && rep.reports[0].transcript.length > 0, 'reports include transcript evidence');
    const resolve = await fetch(`${URL}/api/admin/reports/${rep.reports[0].id}/resolve`, { method: 'POST', headers: H, body: JSON.stringify({ action: 'dismiss' }) });
    ok(resolve.ok, 'report can be dismissed');
    const bans = await (await fetch(`${URL}/api/admin/bans`, { headers: H })).json();
    const lift = await fetch(`${URL}/api/admin/bans/${bans.bans[0].id}/lift`, { method: 'POST', headers: H });
    ok(lift.ok, 'ban can be lifted');
    const back = await client(target).then(() => true).catch(() => false);
    ok(back, 'client can connect again after ban is lifted');

    const ann = await fetch(`${URL}/api/admin/announcements`, { method: 'POST', headers: H, body: JSON.stringify({ title: 'Hello campus', body: 'Be kind to each other.' }) });
    ok(ann.status === 201, 'announcement created');
    const info = await (await fetch(`${URL}/api/public/info`)).json();
    ok(info.announcements.length === 1 && typeof info.online === 'number', 'public info shows announcement and online count');
    const evil = await fetch(`${URL}/api/admin/announcements`, { method: 'POST', headers: { ...H, Origin: 'https://evil.example' }, body: JSON.stringify({ title: 'x1x', body: 'y1y' }) });
    ok(evil.status === 403, 'cross-site origin is rejected');
    ok(!JSON.stringify(rep).includes(target), 'admin report API does not leak raw client ids');

    for (const s of [b, t, ...reports]) s.disconnect();
  } catch (e) {
    console.error('TEST ERROR:', e);
    failed++;
  } finally {
    try { process.kill(-srv.pid!, 'SIGTERM'); } catch { /* already stopped */ }
    await wait(500);
    try { fs.rmSync(dir, { recursive: true, force: true }); } catch { /* temp folder, ignore */ }
  }
  console.log(failed ? `\n${failed} check(s) FAILED` : '\nAll checks passed');
  process.exit(failed ? 1 : 0);
}

main().catch((e) => { console.error(e); process.exit(1); });
