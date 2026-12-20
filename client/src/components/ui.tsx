import { ReactNode, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { Loader2, Megaphone, ShieldCheck, X } from 'lucide-react';
import { Announcement } from '../types';

export function Logo({ compact = false }: { compact?: boolean }) {
  return (
    <Link to="/" className="inline-flex items-center gap-2.5" aria-label="IUBAT STRANGER home">
      <span className="grid h-10 w-10 place-items-center rounded-xl bg-gradient-to-br from-brand to-brand-deep shadow-glow">
        <ShieldCheck className="h-5 w-5 text-white" />
      </span>
      {!compact && (
        <span className="leading-tight">
          <span className="block text-[15px] font-extrabold tracking-wide text-white">IUBAT <span className="text-brand-mint">STRANGER</span></span>
          <span className="block text-[10px] uppercase tracking-[0.22em] text-gray-400">Connect Beyond Identity</span>
        </span>
      )}
    </Link>
  );
}

export function OnlinePill({ count }: { count: number | null }) {
  return (
    <span className="inline-flex items-center gap-2 rounded-full border border-brand/30 bg-brand/10 px-3.5 py-1.5 text-sm font-medium text-brand-mint">
      <span className="relative flex h-2 w-2">
        <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-brand opacity-70" />
        <span className="relative inline-flex h-2 w-2 rounded-full bg-brand" />
      </span>
      {count === null ? '…' : count} online
    </span>
  );
}

export function Footer() {
  return (
    <footer className="py-6 text-center">
      <p className="text-[11px] tracking-[0.2em] text-gray-500">Develop by TAJDID</p>
    </footer>
  );
}

export const Spinner = ({ className = '' }: { className?: string }) => <Loader2 className={`h-5 w-5 animate-spin text-brand ${className}`} />;

export function Modal({ open, onClose, title, children }: { open: boolean; onClose: () => void; title: string; children: ReactNode }) {
  useEffect(() => {
    if (!open) return;
    const h = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', h);
    return () => window.removeEventListener('keydown', h);
  }, [open, onClose]);
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 grid place-items-center bg-black/70 p-4 backdrop-blur-sm" onClick={onClose}>
      <div className="card w-full max-w-md animate-rise p-6" onClick={(e) => e.stopPropagation()} role="dialog" aria-modal="true" aria-label={title}>
        <div className="mb-4 flex items-center justify-between">
          <h3 className="text-lg font-bold text-white">{title}</h3>
          <button onClick={onClose} aria-label="Close" className="rounded-lg p-1 text-gray-400 transition hover:bg-white/10 hover:text-white"><X className="h-5 w-5" /></button>
        </div>
        {children}
      </div>
    </div>
  );
}

export function Announcements({ items }: { items: Announcement[] }) {
  if (!items.length) return null;
  return (
    <div className="space-y-2">
      {items.map((a) => (
        <div key={a.id} className="flex gap-3 rounded-2xl border border-brand/30 bg-brand/10 px-4 py-3">
          <Megaphone className="mt-0.5 h-4 w-4 shrink-0 text-brand-mint" />
          <div className="text-sm"><p className="font-semibold text-white">{a.title}</p><p className="text-gray-300">{a.body}</p></div>
        </div>
      ))}
    </div>
  );
}

export const ErrorNote = ({ msg }: { msg: string | null }) =>
  msg ? <p role="alert" className="rounded-lg border border-red-500/30 bg-red-500/10 px-3 py-2 text-sm text-red-300">{msg}</p> : null;
