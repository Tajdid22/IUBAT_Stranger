import { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { ArrowRight, EyeOff, Flag, MousePointerClick, ShieldCheck, Shuffle, Smartphone, Sparkles, Timer, UserX, Zap } from 'lucide-react';
import { api } from '../services/api';
import { acceptGate, hasAcceptedGate } from '../services/identity';
import { Announcement } from '../types';
import { Announcements, Footer, Logo, OnlinePill } from '../components/ui';
import { GateDialog } from '../components/Dialogs';

const features = [
  { icon: Zap, title: 'Instant matching', text: 'Press one button and you are talking to a fellow student within seconds.' },
  { icon: UserX, title: 'No sign-up', text: 'No accounts, no passwords, no real names. Just open the page and start.' },
  { icon: EyeOff, title: 'Truly anonymous', text: 'Nobody sees who you are. Chat messages are not stored on our servers.' },
  { icon: ShieldCheck, title: 'Moderated & safe', text: 'Report or block anyone in one tap. Repeat offenders are timed out automatically.' },
  { icon: Shuffle, title: 'Skip anytime', text: 'Not feeling it? Move on to the next stranger instantly.' },
  { icon: Smartphone, title: 'Works everywhere', text: 'Designed for phones first. No app to install.' },
];

const steps = [
  { icon: MousePointerClick, title: 'Press start', text: 'Confirm the short safety rules once and enter the chat.' },
  { icon: Shuffle, title: 'Get matched', text: 'We pair you with another student who is looking right now.' },
  { icon: Timer, title: 'Chat or skip', text: 'Talk as long as you like, or tap Next to meet someone new.' },
];

/** Decorative illustration of a conversation (not interactive). */
function HeroPreview() {
  return (
    <div aria-hidden="true" className="relative hidden animate-rise lg:block">
      <div className="absolute -inset-6 rounded-[2.5rem] bg-brand/10 blur-3xl" />
      <div className="card relative mx-auto w-full max-w-sm rounded-3xl p-4">
        <div className="flex items-center gap-3 border-b border-ink-line pb-3">
          <span className="grid h-10 w-10 place-items-center rounded-full bg-brand/20"><Sparkles className="h-5 w-5 text-brand-mint" /></span>
          <div><p className="text-sm font-semibold text-white">You are connected</p><p className="text-xs text-gray-400">A new conversation has started</p></div>
        </div>
        <div className="space-y-2.5 py-4 text-sm">
          <p className="mx-auto w-fit rounded-full bg-white/5 px-3 py-1 text-xs text-gray-300">You are connected. Say hello! 👋</p>
          <p className="w-fit max-w-[80%] rounded-2xl rounded-bl-md bg-white/[0.08] px-3.5 py-2 text-gray-100">Hey! Which batch are you in?</p>
          <p className="ml-auto w-fit max-w-[80%] rounded-2xl rounded-br-md bg-gradient-to-br from-brand to-brand-deep px-3.5 py-2 text-white">Hi 👋 I’m in 3rd year. You?</p>
          <p className="w-fit rounded-2xl rounded-bl-md bg-white/[0.08] px-3.5 py-2.5"><span className="flex gap-1">{[0, 1, 2].map((i) => <span key={i} className="h-1.5 w-1.5 animate-blink rounded-full bg-brand-mint" style={{ animationDelay: `${i * 0.2}s` }} />)}</span></p>
        </div>
        <div className="flex items-center gap-2 border-t border-ink-line pt-3"><div className="h-9 flex-1 rounded-xl border border-ink-line bg-ink/80" /><div className="h-9 w-9 rounded-xl bg-gradient-to-br from-brand to-brand-deep" /></div>
      </div>
    </div>
  );
}

export default function Landing() {
  const nav = useNavigate();
  const loc = useLocation();
  const [gate, setGate] = useState(!!(loc.state as { gate?: boolean } | null)?.gate);
  const [online, setOnline] = useState<number | null>(null);
  const [ann, setAnn] = useState<Announcement[]>([]);

  useEffect(() => {
    const load = () => api.get<{ online: number; announcements: Announcement[] }>('/public/info').then((r) => { setOnline(r.online); setAnn(r.announcements); }).catch(() => undefined);
    load();
    const t = window.setInterval(load, 15000);
    return () => window.clearInterval(t);
  }, []);

  const start = () => (hasAcceptedGate() ? nav('/chat') : setGate(true));

  return (
    <div className="min-h-full bg-ink">
      <section className="campus-bg relative flex min-h-[100dvh] flex-col">
        <header className="mx-auto flex w-full max-w-6xl items-center justify-between px-5 py-5">
          <Logo />
          <OnlinePill count={online} />
        </header>

        <div className="mx-auto grid w-full max-w-6xl flex-1 content-center items-center gap-12 px-5 pb-20 pt-6 lg:grid-cols-[1.2fr_1fr]">
          <div className="max-w-3xl">
            <span className="chip mb-6 animate-rise">Anonymous campus chat · No sign-up</span>
            <h1 className="glow-text animate-rise text-[2.6rem] font-extrabold leading-[1.05] tracking-tight text-white sm:text-6xl lg:text-7xl">
              Meet Your Campus.<br /><span className="bg-gradient-to-r from-brand to-brand-mint bg-clip-text text-transparent">Beyond Identity.</span>
            </h1>
            <p className="mt-6 max-w-xl animate-rise text-lg leading-relaxed text-gray-200">
              Talk to a random IUBAT student, completely anonymously. No account. No name. Just a conversation.
            </p>
            <div className="mt-9 flex flex-wrap items-center gap-3 animate-rise">
              <button onClick={start} className="btn-primary px-8 py-4 text-base">Start Chatting <ArrowRight className="h-5 w-5" /></button>
              <a href="#how" className="btn-ghost px-6 py-4 text-base">How it works</a>
            </div>
            <div className="mt-6 max-w-lg"><Announcements items={ann} /></div>
          </div>
          <HeroPreview />
        </div>
      </section>

      <section id="features" className="mx-auto max-w-6xl px-5 py-24">
        <p className="text-center text-xs font-bold uppercase tracking-[0.25em] text-brand-mint">Why IUBAT STRANGER</p>
        <h2 className="mt-3 text-center text-3xl font-bold text-white sm:text-4xl">Simple, private and respectful</h2>
        <div className="mt-12 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {features.map((f) => (
            <div key={f.title} className="card p-6 transition duration-300 hover:-translate-y-1 hover:border-brand/50 hover:shadow-glow">
              <span className="grid h-11 w-11 place-items-center rounded-xl bg-brand/15"><f.icon className="h-5 w-5 text-brand" /></span>
              <h3 className="mt-4 font-semibold text-white">{f.title}</h3>
              <p className="mt-1.5 text-sm leading-relaxed text-gray-400">{f.text}</p>
            </div>
          ))}
        </div>
      </section>

      <section id="how" className="border-y border-ink-line bg-ink-card/40 py-24">
        <div className="mx-auto max-w-5xl px-5">
          <h2 className="text-center text-3xl font-bold text-white sm:text-4xl">How it works</h2>
          <div className="mt-14 grid gap-10 md:grid-cols-3">
            {steps.map((s, i) => (
              <div key={s.title} className="text-center">
                <div className="mx-auto grid h-16 w-16 place-items-center rounded-2xl bg-gradient-to-br from-brand to-brand-deep shadow-glow"><s.icon className="h-7 w-7 text-white" /></div>
                <p className="mt-5 text-xs font-bold uppercase tracking-[0.25em] text-brand-mint">Step {i + 1}</p>
                <h3 className="mt-1 text-lg font-semibold text-white">{s.title}</h3>
                <p className="mx-auto mt-1.5 max-w-xs text-sm text-gray-400">{s.text}</p>
              </div>
            ))}
          </div>
          <div className="mt-14 text-center"><button onClick={start} className="btn-primary px-8 py-3.5">Start Chatting <ArrowRight className="h-4 w-4" /></button></div>
        </div>
      </section>

      <section className="mx-auto max-w-5xl px-5 py-24">
        <div className="card grid gap-8 rounded-3xl p-8 sm:p-10 md:grid-cols-2">
          <div>
            <span className="grid h-12 w-12 place-items-center rounded-xl bg-brand/15"><Flag className="h-6 w-6 text-brand" /></span>
            <h2 className="mt-4 text-3xl font-bold text-white">Privacy &amp; safety</h2>
            <p className="mt-3 text-gray-400">Anonymous should never mean unaccountable. Here is how we protect everyone.</p>
          </div>
          <ul className="space-y-3.5 text-sm text-gray-200">
            {[
              'No personal data is collected. You never give a name, email or ID.',
              'Chat messages are not saved. Only a short snapshot is kept if a report is filed.',
              'Report or block any stranger with one tap.',
              'Moderators review reports and can ban abusive users.',
              'Several reports against the same person trigger an automatic timeout.',
              'You must confirm you are 18+ and agree to the rules before entering.',
            ].map((t) => (
              <li key={t} className="flex gap-3"><ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-brand" />{t}</li>
            ))}
          </ul>
        </div>
      </section>

      <footer className="border-t border-ink-line">
        <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-2 px-5 pt-8 sm:flex-row">
          <Logo compact />
          <p className="text-xs text-gray-500">Connect Beyond Identity.</p>
          <Link to="/admin" className="text-xs text-gray-600 hover:text-gray-400">Moderator login</Link>
        </div>
        <Footer />
      </footer>

      <GateDialog open={gate} onClose={() => setGate(false)} onAccept={() => { acceptGate(); nav('/chat'); }} />
    </div>
  );
}
