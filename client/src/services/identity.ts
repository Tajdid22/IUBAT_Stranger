/**
 * There are no accounts. Each browser gets a random anonymous id that is only used so that
 * "block" and bans keep working. It contains no personal information.
 */
const ID_KEY = 'iubat_stranger_cid';
const GATE_KEY = 'iubat_stranger_gate_v1';

let memoryId: string | null = null;

export function getClientId(): string {
  try {
    const existing = localStorage.getItem(ID_KEY);
    if (existing && /^[A-Za-z0-9_-]{16,64}$/.test(existing)) return existing;
    const fresh = (crypto.randomUUID?.() ?? `${Date.now()}${Math.random()}`).replace(/[^A-Za-z0-9_-]/g, '');
    const id = fresh.padEnd(24, 'x').slice(0, 40);
    localStorage.setItem(ID_KEY, id);
    return id;
  } catch {
    // Storage blocked (private mode): fall back to an id that lasts until the tab closes
    memoryId ??= `m${Math.random().toString(36).slice(2)}${Math.random().toString(36).slice(2)}`.padEnd(20, 'x').slice(0, 30);
    return memoryId;
  }
}

export const hasAcceptedGate = () => {
  try { return localStorage.getItem(GATE_KEY) !== null; } catch { return false; }
};
export const acceptGate = () => {
  try { localStorage.setItem(GATE_KEY, String(Date.now())); } catch { /* ignore */ }
};
