import { FormEvent, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ShieldAlert } from 'lucide-react';
import { ErrorNote, Modal } from './ui';
import { REPORT_REASONS } from '../types';

/** Shown once before first entry. We cannot verify age without accounts, so this is an explicit confirmation. */
export function GateDialog({ open, onClose, onAccept }: { open: boolean; onClose: () => void; onAccept: () => void }) {
  const [adult, setAdult] = useState(false);
  const [rules, setRules] = useState(false);
  useEffect(() => { if (open) { setAdult(false); setRules(false); } }, [open]);
  return (
    <Modal open={open} onClose={onClose} title="Before you start">
      <div className="space-y-4">
        <p className="text-sm text-gray-300">IUBAT STRANGER pairs you with a random student. You stay anonymous, and so do they.</p>
        <label className="flex cursor-pointer items-start gap-3 rounded-xl border border-ink-line bg-ink/60 p-3 text-sm text-gray-200">
          <input type="checkbox" className="mt-0.5 h-4 w-4 accent-emerald-500" checked={adult} onChange={(e) => setAdult(e.target.checked)} />
          I am 18 years old or older.
        </label>
        <label className="flex cursor-pointer items-start gap-3 rounded-xl border border-ink-line bg-ink/60 p-3 text-sm text-gray-200">
          <input type="checkbox" className="mt-0.5 h-4 w-4 accent-emerald-500" checked={rules} onChange={(e) => setRules(e.target.checked)} />
          <span>I will be respectful, I will not share personal information, and I understand that abusive users can be reported and banned.</span>
        </label>
        <button className="btn-primary w-full py-3" disabled={!adult || !rules} onClick={onAccept}>Enter chat</button>
        <p className="text-center text-xs text-gray-500">Messages are not stored. They are only kept in a short snapshot if someone files a report.</p>
      </div>
    </Modal>
  );
}

export function ReportDialog({ open, onClose, onSubmit }: { open: boolean; onClose: () => void; onSubmit: (reason: string, details: string, block: boolean) => Promise<{ ok: boolean; error?: string }> }) {
  const [reason, setReason] = useState<string>(REPORT_REASONS[0]);
  const [details, setDetails] = useState('');
  const [block, setBlock] = useState(true);
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  useEffect(() => { if (open) { setDone(false); setErr(null); setDetails(''); setReason(REPORT_REASONS[0]); setBlock(true); } }, [open]);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true); setErr(null);
    const r = await onSubmit(reason, details, block);
    setBusy(false);
    if (r.ok) setDone(true); else setErr(r.error ?? 'Could not send the report.');
  };

  return (
    <Modal open={open} onClose={onClose} title="Report this stranger">
      {done ? (
        <div className="space-y-4 text-center">
          <ShieldAlert className="mx-auto h-10 w-10 text-brand" />
          <p className="text-sm text-gray-300">Thank you. Moderators will review the recent messages from this chat.</p>
          <button className="btn-primary w-full" onClick={onClose}>Close</button>
        </div>
      ) : (
        <form onSubmit={submit} className="space-y-4">
          <div>
            <label className="label" htmlFor="rep-reason">Reason</label>
            <select id="rep-reason" className="input" value={reason} onChange={(e) => setReason(e.target.value)}>
              {REPORT_REASONS.map((r) => <option key={r}>{r}</option>)}
            </select>
          </div>
          <div>
            <label className="label" htmlFor="rep-details">Details (optional)</label>
            <textarea id="rep-details" className="input min-h-[80px]" maxLength={500} value={details} onChange={(e) => setDetails(e.target.value)} />
          </div>
          <label className="flex cursor-pointer items-center gap-3 text-sm text-gray-200">
            <input type="checkbox" className="h-4 w-4 accent-emerald-500" checked={block} onChange={(e) => setBlock(e.target.checked)} />
            Also block this stranger and end the chat
          </label>
          <ErrorNote msg={err} />
          <button className="btn-danger w-full" disabled={busy}>{busy ? 'Sending…' : 'Send report'}</button>
        </form>
      )}
    </Modal>
  );
}

export function BannedScreen({ reason, until }: { reason: string; until: number | null }) {
  return (
    <div className="mx-auto max-w-md px-4 py-16 text-center">
      <ShieldAlert className="mx-auto h-12 w-12 text-red-400" />
      <h1 className="mt-4 text-2xl font-bold text-white">You have been restricted</h1>
      <p className="mt-2 text-sm text-gray-400">{reason}</p>
      <p className="mt-1 text-sm text-gray-400">{until ? `Access returns on ${new Date(until).toLocaleString()}.` : 'This restriction is permanent.'}</p>
      <Link to="/" className="btn-ghost mt-6">Back to home</Link>
    </div>
  );
}
