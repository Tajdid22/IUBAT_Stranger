import { FormEvent, ReactNode, useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Activity, Ban, Flag, LayoutDashboard, LogOut, Megaphone, MessageCircle, ScrollText, Users } from 'lucide-react';
import { ago, api, ApiError, fullTime } from '../services/api';
import { ErrorNote, Footer, Logo, Spinner } from '../components/ui';

type Tab = 'overview' | 'reports' | 'bans' | 'announcements' | 'logs';
const tabs: { id: Tab; label: string; icon: typeof Flag }[] = [
  { id: 'overview', label: 'Overview', icon: LayoutDashboard },
  { id: 'reports', label: 'Reports', icon: Flag },
  { id: 'bans', label: 'Bans', icon: Ban },
  { id: 'announcements', label: 'Announcements', icon: Megaphone },
  { id: 'logs', label: 'Activity log', icon: ScrollText },
];

export default function Admin() {
  const [authed, setAuthed] = useState<boolean | null>(null);
  const [tab, setTab] = useState<Tab>('overview');

  useEffect(() => { api.get<{ admin: boolean }>('/admin/me').then((r) => setAuthed(r.admin)).catch(() => setAuthed(false)); }, []);

  if (authed === null) return <div className="grid min-h-full place-items-center bg-ink"><Spinner className="h-8 w-8" /></div>;
  if (!authed) return <Login onDone={() => setAuthed(true)} />;

  return (
    <div className="flex min-h-full flex-col bg-ink lg:flex-row">
      <aside className="shrink-0 border-b border-ink-line bg-ink-card/60 p-3 lg:w-64 lg:border-b-0 lg:border-r lg:p-4">
        <div className="mb-3 flex items-center justify-between lg:mb-6"><Logo /><span className="chip lg:hidden">Admin</span></div>
        <nav className="flex gap-1 overflow-x-auto lg:flex-col">
          {tabs.map((t) => (
            <button key={t.id} onClick={() => setTab(t.id)} className={`flex shrink-0 items-center gap-2.5 whitespace-nowrap rounded-xl px-3 py-2.5 text-sm font-medium transition ${tab === t.id ? 'bg-brand/15 text-brand-mint' : 'text-gray-300 hover:bg-white/5'}`}><t.icon className="h-4 w-4" />{t.label}</button>
          ))}
        </nav>
        <div className="mt-4 hidden gap-2 lg:flex lg:flex-col">
          <Link to="/" className="px-3 text-sm text-gray-400 hover:text-white">← Back to site</Link>
          <button className="flex items-center gap-2 px-3 text-left text-sm text-gray-400 hover:text-white" onClick={async () => { await api.post('/admin/logout'); setAuthed(false); }}><LogOut className="h-4 w-4" />Log out</button>
        </div>
      </aside>
      <div className="flex min-w-0 flex-1 flex-col">
        <main className="mx-auto w-full max-w-5xl flex-1 p-4 lg:p-8">
          {tab === 'overview' && <Overview />}
          {tab === 'reports' && <Reports />}
          {tab === 'bans' && <Bans />}
          {tab === 'announcements' && <Announcements />}
          {tab === 'logs' && <Logs />}
        </main>
        <Footer />
      </div>
    </div>
  );
}

function Login({ onDone }: { onDone: () => void }) {
  const [pw, setPw] = useState('');
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const submit = async (e: FormEvent) => {
    e.preventDefault(); setBusy(true); setErr(null);
    try { await api.post('/admin/login', { password: pw }); onDone(); } catch (e) { setErr((e as ApiError).message); } finally { setBusy(false); }
  };
  return (
    <div className="campus-bg flex min-h-full flex-col">
      <div className="flex flex-1 items-center justify-center px-4 py-10">
        <form onSubmit={submit} className="card w-full max-w-sm animate-rise space-y-4 p-7">
          <div className="flex justify-center"><Logo /></div>
          <h1 className="text-center text-xl font-bold text-white">Moderator login</h1>
          <div><label className="label" htmlFor="pw">Admin password</label><input id="pw" type="password" className="input" autoFocus autoComplete="current-password" value={pw} onChange={(e) => setPw(e.target.value)} required /></div>
          <ErrorNote msg={err} />
          <button className="btn-primary w-full" disabled={busy}>{busy ? 'Checking…' : 'Log in'}</button>
          <Link to="/" className="block text-center text-sm text-gray-400 hover:text-white">← Back to site</Link>
        </form>
      </div>
      <Footer />
    </div>
  );
}

function useLoad<T>(path: string, pollMs = 0) {
  const [data, setData] = useState<T | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const reload = useCallback(() => { api.get<T>(path).then((d) => { setData(d); setErr(null); }).catch((e) => setErr(e.message)); }, [path]);
  useEffect(() => {
    setData(null); reload();
    if (!pollMs) return;
    const t = window.setInterval(reload, pollMs);
    return () => window.clearInterval(t);
  }, [reload, pollMs]);
  return { data, err, reload };
}

const H = ({ children }: { children: ReactNode }) => <h1 className="mb-5 text-2xl font-bold text-white">{children}</h1>;
const Loading = () => <div className="grid min-h-[30vh] place-items-center"><Spinner className="h-7 w-7" /></div>;
const Empty = ({ text }: { text: string }) => <div className="card px-6 py-12 text-center text-sm text-gray-400">{text}</div>;
async function act(fn: () => Promise<unknown>, after: () => void) { try { await fn(); after(); } catch (e) { alert((e as Error).message); } }

interface Stats {
  live: { online: number; waiting: number; activeChats: number };
  today: { chats: number; messages: number; reports: number };
  totals: { chats: number; messages: number; reports: number };
  openReports: number; activeBans: number;
  series: { date: string; chats: number; messages: number; reports: number }[];
}

function Overview() {
  const { data, err } = useLoad<Stats>('/admin/stats', 5000);
  if (err) return <ErrorNote msg={err} />;
  if (!data) return <Loading />;
  const max = Math.max(1, ...data.series.map((d) => d.chats));
  const cards = [
    { label: 'Online now', value: data.live.online, icon: Users },
    { label: 'Waiting for a match', value: data.live.waiting, icon: Activity },
    { label: 'Active chats', value: data.live.activeChats, icon: MessageCircle },
    { label: 'Chats today', value: data.today.chats, icon: MessageCircle },
    { label: 'Open reports', value: data.openReports, icon: Flag },
    { label: 'Active bans', value: data.activeBans, icon: Ban },
  ];
  return (
    <>
      <H>Overview</H>
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {cards.map((c) => (
          <div key={c.label} className="card p-5"><c.icon className="h-5 w-5 text-brand" /><p className="mt-3 text-3xl font-extrabold text-white">{c.value}</p><p className="text-sm text-gray-400">{c.label}</p></div>
        ))}
      </div>
      <div className="card mt-5 p-5">
        <p className="font-semibold text-white">Chats started, last 14 days</p>
        <div className="mt-4 flex h-36 items-end gap-1.5" role="img" aria-label="Bar chart of chats per day">
          {data.series.map((d) => (
            <div key={d.date} className="group relative flex h-full flex-1 flex-col justify-end">
              <div className="w-full rounded-t bg-gradient-to-t from-brand-deep to-brand transition group-hover:brightness-125" style={{ height: `${Math.max(3, (d.chats / max) * 100)}%` }} />
              <span className="pointer-events-none absolute -top-6 left-1/2 hidden -translate-x-1/2 whitespace-nowrap rounded bg-black/80 px-2 py-0.5 text-[10px] text-white group-hover:block">{d.date.slice(5)}: {d.chats}</span>
            </div>
          ))}
        </div>
        <p className="mt-3 text-xs text-gray-500">All time: {data.totals.chats} chats · {data.totals.messages} messages · {data.totals.reports} reports. Message text is never stored; only counts.</p>
      </div>
    </>
  );
}

interface Report { id: string; at: number; reason: string; details: string; status: string; resolution: string | null; transcript: { who: 'reporter' | 'reported'; body: string; at: number }[]; reportsAgainstTarget: number; targetBanned: boolean }

function Reports() {
  const [status, setStatus] = useState('OPEN');
  const { data, err, reload } = useLoad<{ reports: Report[] }>(`/admin/reports?status=${status}`);
  const [open, setOpen] = useState<string | null>(null);
  const resolve = (r: Report, action: 'dismiss' | 'resolve' | 'ban', hours = 24) => {
    const note = action === 'dismiss' ? '' : prompt(action === 'ban' ? 'Reason for the ban (optional):' : 'Note (optional):') ?? '';
    act(() => api.post(`/admin/reports/${r.id}/resolve`, { action, hours, note }), reload);
  };
  return (
    <>
      <H>Reports</H>
      <div className="mb-4 flex gap-2">{['OPEN', 'RESOLVED', 'DISMISSED'].map((s) => <button key={s} onClick={() => setStatus(s)} className={status === s ? 'btn-primary px-3 py-1.5' : 'btn-ghost px-3 py-1.5'}>{s}</button>)}</div>
      <ErrorNote msg={err} />
      {!data ? <Loading /> : data.reports.length === 0 ? <Empty text="No reports here." /> : (
        <div className="space-y-3">
          {data.reports.map((r) => (
            <div key={r.id} className="card space-y-3 p-4">
              <div className="flex flex-wrap items-center gap-2 text-sm">
                <span className="chip">{r.reason}</span>
                {r.reportsAgainstTarget > 1 && <span className="rounded-full border border-amber-400/30 bg-amber-400/10 px-2.5 py-0.5 text-xs text-amber-300">{r.reportsAgainstTarget} reports on this user</span>}
                {r.targetBanned && <span className="rounded-full border border-red-400/30 bg-red-400/10 px-2.5 py-0.5 text-xs text-red-300">currently banned</span>}
                <span className="ml-auto text-xs text-gray-500" title={fullTime(r.at)}>{ago(r.at)}</span>
              </div>
              {r.details && <p className="text-sm text-gray-300">“{r.details}”</p>}
              <button className="text-xs text-brand-mint hover:underline" onClick={() => setOpen(open === r.id ? null : r.id)}>{open === r.id ? 'Hide' : 'Show'} chat snapshot ({r.transcript.length} messages)</button>
              {open === r.id && (
                <div className="max-h-64 space-y-1.5 overflow-y-auto rounded-xl bg-black/30 p-3 text-sm">
                  {r.transcript.length === 0 && <p className="text-gray-500">No messages were exchanged.</p>}
                  {r.transcript.map((l, i) => <p key={i}><span className={`font-semibold ${l.who === 'reported' ? 'text-red-300' : 'text-brand-mint'}`}>{l.who === 'reported' ? 'Reported user' : 'Reporter'}</span> <span className="text-[10px] text-gray-500">{new Date(l.at).toLocaleTimeString()}</span><br /><span className="whitespace-pre-wrap break-words text-gray-200">{l.body}</span></p>)}
                </div>
              )}
              {r.resolution && <p className="text-xs text-brand-mint">Resolution: {r.resolution}</p>}
              {r.status === 'OPEN' && (
                <div className="flex flex-wrap gap-2">
                  <button className="btn-ghost px-3 py-1.5" onClick={() => resolve(r, 'dismiss')}>Dismiss</button>
                  <button className="btn-ghost px-3 py-1.5" onClick={() => resolve(r, 'resolve')}>Mark resolved</button>
                  <button className="btn-danger px-3 py-1.5" onClick={() => resolve(r, 'ban', 24)}>Ban 24h</button>
                  <button className="btn-danger px-3 py-1.5" onClick={() => resolve(r, 'ban', 24 * 7)}>Ban 7 days</button>
                  <button className="btn-danger px-3 py-1.5" onClick={() => confirm('Ban permanently?') && resolve(r, 'ban', 0)}>Ban forever</button>
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </>
  );
}

function Bans() {
  const { data, err, reload } = useLoad<{ bans: { id: string; at: number; reason: string; by: string; expiresAt: number | null; liftedAt: number | null; active: boolean }[] }>('/admin/bans');
  return (
    <>
      <H>Bans</H>
      <ErrorNote msg={err} />
      {!data ? <Loading /> : data.bans.length === 0 ? <Empty text="Nobody has been banned." /> : (
        <div className="card divide-y divide-ink-line">
          {data.bans.map((b) => (
            <div key={b.id} className="flex flex-wrap items-center justify-between gap-3 p-4">
              <div>
                <p className="text-sm font-medium text-white">{b.reason} <span className="chip ml-1">{b.by}</span></p>
                <p className="text-xs text-gray-500">{ago(b.at)} · {b.liftedAt ? 'lifted' : b.expiresAt ? (b.active ? `until ${fullTime(b.expiresAt)}` : 'expired') : 'permanent'}</p>
              </div>
              {b.active ? <button className="btn-ghost px-3 py-1.5" onClick={() => act(() => api.post(`/admin/bans/${b.id}/lift`), reload)}>Lift ban</button> : <span className="text-xs text-gray-500">inactive</span>}
            </div>
          ))}
        </div>
      )}
    </>
  );
}

function Announcements() {
  const { data, err, reload } = useLoad<{ announcements: { id: string; title: string; body: string; active: boolean; at: number }[] }>('/admin/announcements');
  const [f, setF] = useState({ title: '', body: '' });
  const add = (e: FormEvent) => { e.preventDefault(); act(() => api.post('/admin/announcements', f), () => { setF({ title: '', body: '' }); reload(); }); };
  return (
    <>
      <H>Announcements</H>
      <form onSubmit={add} className="card mb-5 space-y-3 p-4">
        <input className="input" placeholder="Title" value={f.title} onChange={(e) => setF({ ...f, title: e.target.value })} required minLength={3} maxLength={100} />
        <textarea className="input min-h-[80px]" placeholder="Message shown to everyone on the site" value={f.body} onChange={(e) => setF({ ...f, body: e.target.value })} required minLength={3} maxLength={500} />
        <button className="btn-primary">Publish</button>
      </form>
      <ErrorNote msg={err} />
      {!data ? <Loading /> : data.announcements.length === 0 ? <Empty text="No announcements yet." /> : (
        <div className="space-y-3">
          {data.announcements.map((a) => (
            <div key={a.id} className="card flex flex-wrap items-start justify-between gap-3 p-4">
              <div><p className="font-semibold text-white">{a.title} {!a.active && <span className="chip ml-1">hidden</span>}</p><p className="text-sm text-gray-300">{a.body}</p><p className="mt-1 text-xs text-gray-500">{ago(a.at)}</p></div>
              <div className="flex gap-2">
                <button className="btn-ghost px-3 py-1.5" onClick={() => act(() => api.post(`/admin/announcements/${a.id}/toggle`), reload)}>{a.active ? 'Hide' : 'Show'}</button>
                <button className="btn-ghost px-3 py-1.5 text-red-300" onClick={() => confirm('Delete this announcement?') && act(() => api.del(`/admin/announcements/${a.id}`), reload)}>Delete</button>
              </div>
            </div>
          ))}
        </div>
      )}
    </>
  );
}

function Logs() {
  const { data, err } = useLoad<{ logs: { id: string; at: number; action: string; details?: string }[] }>('/admin/logs');
  return (
    <>
      <H>Activity log</H>
      <ErrorNote msg={err} />
      {!data ? <Loading /> : data.logs.length === 0 ? <Empty text="Nothing yet." /> : (
        <div className="card divide-y divide-ink-line">
          {data.logs.map((l) => (
            <div key={l.id} className="flex flex-wrap items-center gap-3 px-4 py-3 text-sm"><span className="chip">{l.action}</span><span className="text-gray-300">{l.details}</span><span className="ml-auto text-xs text-gray-500">{fullTime(l.at)}</span></div>
          ))}
        </div>
      )}
    </>
  );
}
