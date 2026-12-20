import { FormEvent, useEffect, useRef, useState } from 'react';
import { Navigate } from 'react-router-dom';
import { Ban, Flag, Heart, Search, SendHorizontal, Smile, Sparkles, UserRoundX, WifiOff, X } from 'lucide-react';
import { useChat } from '../hooks/useChat';
import { hasAcceptedGate } from '../services/identity';
import { clock } from '../services/api';
import { Announcements, Footer, Logo, OnlinePill } from '../components/ui';
import { BannedScreen, ReportDialog } from '../components/Dialogs';
import EmojiPicker from '../components/EmojiPicker';

export default function Chat() {
  if (!hasAcceptedGate()) return <Navigate to="/" state={{ gate: true }} replace />;
  return <ChatScreen />;
}

function ChatScreen() {
  const c = useChat();
  const [text, setText] = useState('');
  const [emoji, setEmoji] = useState(false);
  const [reporting, setReporting] = useState(false);
  const bottom = useRef<HTMLDivElement>(null);
  const input = useRef<HTMLInputElement>(null);

  useEffect(() => { bottom.current?.scrollIntoView({ behavior: 'smooth', block: 'end' }); }, [c.messages, c.partnerTyping]);
  useEffect(() => { if (c.phase === 'chatting') input.current?.focus(); }, [c.phase]);

  if (c.phase === 'banned') return <div className="min-h-full bg-ink"><BannedScreen reason={c.ban?.reason ?? 'Rule violation'} until={c.ban?.until ?? null} /></div>;
  if (c.phase === 'replaced') {
    return (
      <div className="grid min-h-full place-items-center bg-ink px-4 text-center">
        <div><h1 className="text-xl font-bold text-white">Chat opened in another tab</h1><p className="mt-2 text-sm text-gray-400">Only one chat can be active at a time. Close this tab or reload to use it here.</p><button className="btn-primary mt-5" onClick={() => location.reload()}>Use this tab</button></div>
      </div>
    );
  }

  const chatting = c.phase === 'chatting';
  const searching = c.phase === 'searching' || c.phase === 'connecting';
  const offline = c.phase === 'offline';

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (!text.trim() || !chatting) return;
    const body = text;
    setText(''); setEmoji(false);
    if (!(await c.send(body))) setText(body);
    input.current?.focus();
  };

  const title = searching ? 'Looking for a stranger…' : chatting ? 'You are connected' : c.phase === 'ended' ? 'Chat ended' : offline ? 'Reconnecting…' : 'Ready when you are';
  const shortTitle = searching ? 'Searching…' : chatting ? 'Connected' : c.phase === 'ended' ? 'Chat ended' : offline ? 'Reconnecting…' : 'Ready';
  const subtitle = searching ? 'Waiting for another student to join' : chatting ? 'A new conversation has started' : c.phase === 'ended' ? 'Find someone new to keep chatting' : offline ? 'Your connection dropped. Trying to get back.' : 'Press the button to meet someone';

  return (
    <div className="flex min-h-full flex-col bg-ink bg-grid">
      <header className="mx-auto flex w-full max-w-3xl items-center justify-between px-4 py-4">
        <Logo />
        <OnlinePill count={c.phase === 'connecting' ? null : c.online} />
      </header>

      <main className="mx-auto w-full max-w-3xl flex-1 space-y-4 px-4 pb-4">
        <Announcements items={c.announcements} />

        <section className="card flex h-[min(620px,calc(100dvh-15rem))] min-h-[420px] flex-col overflow-hidden rounded-3xl" aria-label="Conversation">
          <div className="flex items-center justify-between gap-3 border-b border-ink-line px-4 py-3.5 sm:px-5">
            <div className="flex min-w-0 items-center gap-3">
              <span className={`relative grid h-11 w-11 shrink-0 place-items-center rounded-full ${chatting ? 'bg-brand/20' : 'bg-white/5'}`}>
                {searching && <span className="absolute inset-0 animate-ping rounded-full bg-brand/30" />}
                {offline ? <WifiOff className="relative h-5 w-5 text-amber-300" /> : searching ? <Search className="relative h-5 w-5 text-brand-mint" /> : c.phase === 'ended' ? <UserRoundX className="h-5 w-5 text-gray-400" /> : <Sparkles className="h-5 w-5 text-brand-mint" />}
              </span>
              <div className="min-w-0">
                <h1 className="truncate font-semibold text-white"><span className="sm:hidden">{shortTitle}</span><span className="hidden sm:inline">{title}</span></h1>
                <p className="truncate text-xs text-gray-400">{subtitle}</p>
              </div>
            </div>
            <div className="flex shrink-0 items-center gap-1.5">
              {c.canReport && (
                <button onClick={() => setReporting(true)} className="flex items-center gap-1.5 rounded-xl px-3 py-2 text-sm font-semibold text-red-400 transition hover:bg-red-500/10" aria-label="Report this stranger"><Flag className="h-4 w-4" /><span className="hidden sm:inline">Report</span></button>
              )}
              {chatting && <button onClick={c.block} className="btn-ghost px-3 py-2" aria-label="Block this stranger" title="Block"><Ban className="h-4 w-4" /></button>}
              {(chatting || searching) && (
                <button onClick={chatting ? c.end : c.cancel} className="btn-ghost px-3 py-2" aria-label={chatting ? 'End chat' : 'Cancel search'} title={chatting ? 'End chat' : 'Cancel'}><X className="h-4 w-4" /></button>
              )}
            </div>
          </div>

          <div className="flex-1 space-y-2.5 overflow-y-auto px-4 py-5 sm:px-5" aria-live="polite">
            {c.messages.length === 0 && (
              <div className="grid h-full place-items-center text-center">
                <div className="max-w-xs">
                  <Heart className="mx-auto h-9 w-9 text-brand/70" />
                  <p className="mt-3 text-sm text-gray-400">{searching ? 'Hang tight. As soon as another student is ready, you will be connected.' : 'No messages yet.'}</p>
                </div>
              </div>
            )}
            {c.messages.map((m) =>
              m.kind === 'system' ? (
                <div key={m.id} className="flex justify-center"><span className="rounded-full bg-white/5 px-3.5 py-1.5 text-xs text-gray-300">{m.body}</span></div>
              ) : (
                <div key={m.id} className={`flex ${m.kind === 'me' ? 'justify-end' : 'justify-start'}`}>
                  <div className={`max-w-[82%] rounded-2xl px-3.5 py-2 text-[15px] leading-relaxed shadow-sm ${m.kind === 'me' ? 'rounded-br-md bg-gradient-to-br from-brand to-brand-deep text-white' : 'rounded-bl-md bg-white/[0.08] text-gray-100'}`}>
                    <p className="whitespace-pre-wrap break-words">{m.body}</p>
                    <p className={`mt-0.5 text-right text-[10px] ${m.kind === 'me' ? 'text-white/70' : 'text-gray-400'}`}>{clock(m.at)}</p>
                  </div>
                </div>
              ),
            )}
            {c.partnerTyping && (
              <div className="flex items-center gap-2 pl-1 text-xs text-gray-400" aria-label="Stranger is typing">
                <span className="flex gap-1 rounded-full bg-white/[0.08] px-3 py-2">{[0, 1, 2].map((i) => <span key={i} className="h-1.5 w-1.5 animate-blink rounded-full bg-brand-mint" style={{ animationDelay: `${i * 0.2}s` }} />)}</span>
              </div>
            )}
            <div ref={bottom} />
          </div>

          {c.notice && <p role="status" className="mx-4 mb-2 rounded-lg bg-amber-500/10 px-3 py-2 text-center text-xs text-amber-300">{c.notice}</p>}

          <form onSubmit={submit} className="relative flex items-center gap-2 border-t border-ink-line p-3 sm:p-4">
            {emoji && <EmojiPicker onPick={(e) => { setText((t) => t + e); input.current?.focus(); }} />}
            <button type="button" disabled={!chatting} onClick={() => setEmoji((v) => !v)} aria-label="Emoji" className="grid h-11 w-11 shrink-0 place-items-center rounded-xl border border-ink-line bg-white/5 text-gray-300 transition hover:border-brand/60 hover:text-white disabled:opacity-40"><Smile className="h-5 w-5" /></button>
            <input ref={input} className="input h-11" placeholder={chatting ? 'Write a message…' : searching ? 'Waiting for a stranger…' : 'Start a new chat to send messages'} maxLength={1000} disabled={!chatting} value={text} onChange={(e) => { setText(e.target.value); c.typing(); }} aria-label="Message" autoComplete="off" />
            <button disabled={!chatting || !text.trim()} aria-label="Send" className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-gradient-to-br from-brand to-brand-deep text-white transition hover:shadow-glow disabled:opacity-40 disabled:shadow-none"><SendHorizontal className="h-5 w-5" /></button>
          </form>
        </section>

        <div className="flex items-center justify-center">
          {c.phase === 'ended' || c.phase === 'idle' ? (
            <button className="btn-primary px-8 py-3 text-base" onClick={c.find}>Find new stranger</button>
          ) : (
            <button className="btn-ghost px-5 py-2.5 disabled:opacity-40" disabled={offline || c.phase === 'connecting'} onClick={c.find}>{chatting ? 'Next stranger →' : 'Restart search'}</button>
          )}
        </div>

        <aside className="card flex gap-3 rounded-2xl p-4">
          <Heart className="mt-0.5 h-5 w-5 shrink-0 text-brand" />
          <div className="text-sm"><p className="font-semibold text-white">Keep it kind. Keep it safe.</p><p className="mt-0.5 text-gray-400">Never share passwords, financial details, your address or private photos. You can leave, block or report at any time.</p></div>
        </aside>
      </main>
      <Footer />
      <ReportDialog open={reporting} onClose={() => setReporting(false)} onSubmit={c.report} />
    </div>
  );
}
