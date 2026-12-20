import { useCallback, useEffect, useRef, useState } from 'react';
import { io, Socket } from 'socket.io-client';
import { API_URL } from '../services/api';
import { getClientId } from '../services/identity';
import { Announcement, Msg, Phase } from '../types';

const sys = (body: string): Msg => ({ id: `sys-${Math.random().toString(36).slice(2)}`, kind: 'system', body, at: Date.now() });

export function useChat() {
  const [phase, _setPhase] = useState<Phase>('connecting');
  const [messages, setMessages] = useState<Msg[]>([]);
  const [partnerTyping, setPartnerTyping] = useState(false);
  const [online, setOnline] = useState(0);
  const [announcements, setAnnouncements] = useState<Announcement[]>([]);
  const [notice, setNotice] = useState<string | null>(null);
  const [canReport, setCanReport] = useState(false);
  const [ban, setBan] = useState<{ reason: string; until: number | null } | null>(null);

  const sock = useRef<Socket | null>(null);
  const phaseRef = useRef<Phase>('connecting');
  const beforeOffline = useRef<Phase>('connecting');
  const typingOff = useRef<number>();
  const partnerTypingOff = useRef<number>();
  const lastTypingSent = useRef(0);

  const setPhase = useCallback((p: Phase) => { phaseRef.current = p; _setPhase(p); }, []);
  const flash = useCallback((text: string) => {
    setNotice(text);
    window.setTimeout(() => setNotice((n) => (n === text ? null : n)), 4000);
  }, []);

  useEffect(() => {
    const s = io(API_URL, { auth: { clientId: getClientId() }, transports: ['websocket', 'polling'] });
    sock.current = s;

    const startSearch = () => {
      setMessages([]);
      setPhase('searching');
      s.emit('find', (r: { ok: boolean; error?: string }) => {
        if (!r.ok) { setPhase('idle'); flash(r.error ?? 'Could not start searching.'); }
      });
    };

    s.on('hello', (h: { state: 'idle' | 'waiting' | 'chatting'; canReport: boolean; online: number; announcements: Announcement[] }) => {
      setOnline(h.online);
      setAnnouncements(h.announcements);
      setCanReport(h.canReport);
      const prev = phaseRef.current === 'offline' ? beforeOffline.current : phaseRef.current;
      if (h.state === 'chatting') {
        if (prev !== 'chatting') setMessages([sys('Reconnected to your chat.')]);
        setPhase('chatting');
      } else if (h.state === 'waiting') {
        setPhase('searching');
      } else if (prev === 'chatting') {
        setPhase('ended');
        setMessages((m) => [...m, sys('Your connection dropped and the chat ended.')]);
      } else if (prev === 'connecting' || prev === 'searching') {
        startSearch(); // entering the chat page starts looking for a stranger straight away
      } else {
        setPhase(prev === 'ended' ? 'ended' : 'idle');
      }
    });

    s.on('searching', () => setPhase('searching'));
    s.on('matched', () => {
      setMessages([sys('You are connected. Say hello! 👋')]);
      setPartnerTyping(false);
      setCanReport(true);
      setPhase('chatting');
    });
    s.on('message', (m: { id: string; body: string; at: number }) => {
      setPartnerTyping(false);
      setMessages((l) => [...l, { id: m.id, kind: 'them', body: m.body, at: m.at }]);
    });
    s.on('typing', (on: boolean) => {
      setPartnerTyping(on);
      window.clearTimeout(partnerTypingOff.current);
      if (on) partnerTypingOff.current = window.setTimeout(() => setPartnerTyping(false), 4000);
    });
    s.on('partner-left', (p: { reason: string }) => {
      setPartnerTyping(false);
      setPhase('ended');
      const text =
        p.reason === 'disconnected' ? 'The stranger lost connection.' :
        p.reason === 'ended' || p.reason === 'next' ? 'The stranger ended the chat.' :
        'The stranger has left the chat.';
      setMessages((l) => [...l, sys(text)]);
    });
    s.on('online', (n: number) => setOnline(n));
    s.on('announcements', (a: Announcement[]) => setAnnouncements(a));
    s.on('banned', (b: { reason: string; until: number | null }) => { setBan(b); setPhase('banned'); });
    s.on('replaced', () => setPhase('replaced'));

    s.on('connect_error', (err: Error & { data?: { reason: string; until: number | null } }) => {
      if (err.message === 'banned') { setBan(err.data ?? { reason: 'Rule violation', until: null }); setPhase('banned'); return; }
      if (err.message === 'rate_limited') { flash('Too many connection attempts. Wait a minute.'); }
      if (phaseRef.current !== 'offline' && phaseRef.current !== 'connecting') beforeOffline.current = phaseRef.current;
      if (phaseRef.current !== 'connecting') setPhase('offline');
    });
    s.on('disconnect', () => {
      if (phaseRef.current === 'banned' || phaseRef.current === 'replaced') return;
      if (phaseRef.current !== 'offline') beforeOffline.current = phaseRef.current;
      setPhase('offline');
    });

    return () => {
      s.removeAllListeners();
      s.disconnect();
      sock.current = null;
    };
  }, [flash, setPhase]);

  const find = useCallback(() => {
    const s = sock.current;
    if (!s) return;
    setMessages([]);
    setPartnerTyping(false);
    setPhase('searching');
    s.emit('find', (r: { ok: boolean; error?: string }) => {
      if (!r.ok) { setPhase('idle'); flash(r.error ?? 'Could not start searching.'); }
    });
  }, [flash, setPhase]);

  const cancel = useCallback(() => {
    sock.current?.emit('cancel', () => undefined);
    setPhase('idle');
  }, [setPhase]);

  const end = useCallback(() => {
    sock.current?.emit('end', () => undefined);
    setPhase('ended');
    setPartnerTyping(false);
    setMessages((l) => [...l, sys('You ended the chat.')]);
  }, [setPhase]);

  const send = useCallback((body: string) => new Promise<boolean>((resolve) => {
    const s = sock.current;
    const text = body.trim();
    if (!s || !text || phaseRef.current !== 'chatting') return resolve(false);
    s.emit('typing', false);
    s.emit('message', { body: text }, (r: { ok: boolean; id?: string; at?: number; error?: string }) => {
      if (r.ok && r.id && r.at) {
        setMessages((l) => [...l, { id: r.id!, kind: 'me', body: text, at: r.at! }]);
        resolve(true);
      } else {
        flash(r.error ?? 'Message not sent.');
        resolve(false);
      }
    });
  }), [flash]);

  const typing = useCallback(() => {
    const s = sock.current;
    if (!s || phaseRef.current !== 'chatting') return;
    const now = Date.now();
    if (now - lastTypingSent.current > 1500) { s.emit('typing', true); lastTypingSent.current = now; }
    window.clearTimeout(typingOff.current);
    typingOff.current = window.setTimeout(() => { s.emit('typing', false); lastTypingSent.current = 0; }, 2000);
  }, []);

  const block = useCallback(() => {
    sock.current?.emit('block', () => undefined);
    setPhase('ended');
    setMessages((l) => [...l, sys('You blocked this stranger. You will not be matched again.')]);
  }, [setPhase]);

  const report = useCallback((reason: string, details: string, blockToo: boolean) => new Promise<{ ok: boolean; error?: string }>((resolve) => {
    const s = sock.current;
    if (!s) return resolve({ ok: false, error: 'Not connected.' });
    s.emit('report', { reason, details, block: blockToo }, (r: { ok: boolean; error?: string }) => {
      if (r.ok && blockToo) {
        setPhase('ended');
        setMessages((l) => [...l, sys('Report sent and stranger blocked.')]);
      }
      resolve(r);
    });
  }), [setPhase]);

  return { phase, messages, partnerTyping, online, announcements, notice, canReport, ban, find, cancel, end, send, typing, block, report };
}
