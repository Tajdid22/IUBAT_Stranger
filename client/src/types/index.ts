export interface Announcement { id: string; title: string; body: string }

export type Phase = 'connecting' | 'idle' | 'searching' | 'chatting' | 'ended' | 'offline' | 'banned' | 'replaced';

export interface Msg { id: string; kind: 'me' | 'them' | 'system'; body: string; at: number }

export const REPORT_REASONS = ['Harassment', 'Hate speech', 'Sexual content', 'Spam or scam', 'Threats', 'Underage user', 'Other'] as const;
