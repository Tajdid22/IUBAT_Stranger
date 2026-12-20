import type { BanRec } from './store';

/** Hooks filled in by the socket layer so REST controllers (admin) can act on live connections. */
export const runtime = {
  kick: (_clientId: string, _ban: BanRec) => {},
  stats: () => ({ online: 0, waiting: 0, activeChats: 0 }),
  announce: () => {},
};
