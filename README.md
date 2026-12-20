# IUBAT STRANGER

*Connect Beyond Identity.* Anonymous 1-to-1 chat for IUBAT students. Open the site, tick two boxes, and you are
talking to a stranger. **No sign-up, no login, no database to install.**

Stack: React + TypeScript + Vite + Tailwind + React Router + Lucide + Socket.IO client · Node + Express + TypeScript + Socket.IO · Zod.

## Run it in VS Code

Requirements: Node.js 20 or newer. Nothing else.

```bash
# 1. open the iubat-stranger folder in VS Code, then in the terminal:
npm run install:all

# 2. create the settings files
#    Windows (PowerShell):  copy server\.env.example server\.env   and   copy client\.env.example client\.env
#    Mac / Linux:           cp server/.env.example server/.env     &&    cp client/.env.example client/.env
#    Then open server/.env and set ADMIN_PASSWORD to your own password (10+ characters).

# 3. start (two terminals)
npm run dev:server     # http://localhost:4000
npm run dev:client     # http://localhost:5173
```

Open http://localhost:5173. To try it alone, open a second **private/incognito window** (each browser profile is a different stranger).

Moderator panel: http://localhost:5173/admin (the password from `server/.env`).

Check everything works: `npm test` (starts its own server and checks matching, chat, reports, bans and the admin API).

## Campus photograph
Put your own authentic IUBAT photo at `client/public/campus.jpg`. No photo is bundled because I will not use another university's image or fake an official one. Without it, a green gradient is shown.

## How it behaves
- **Instant chat:** entering `/chat` immediately searches for a stranger. *Next stranger* ends the chat and searches again.
- **Matching rules:** never matches you with yourself, never pairs people who blocked each other, avoids re-matching the same two people for 2 minutes, one active chat per person, and a second tab replaces the first.
- **Live features:** online count, typing indicator, timestamps, emoji picker, connection status, automatic reconnect (a 10 second drop does not end your chat).
- **Safety:** one-time 18+ and rules confirmation, Report (with reason), Block, rate limits, and an automatic 1-hour timeout when 3 different people report the same stranger within 24 hours.
- **Moderator panel:** live stats, reports with a snapshot of the last messages, ban (24h / 7 days / permanent) and lift ban, announcements shown to everyone, activity log.

## Privacy
- No names, emails, IDs or passwords are collected from chatters. A random id in the browser is used only so blocking and bans work.
- Chat messages are **never saved**. When someone reports, the last 40 messages of that chat are saved with the report so a moderator can judge it. Closed reports are deleted after `REPORT_RETENTION_DAYS` (default 90).
- Reports, bans and announcements live in one small file: `server/data/db.json`.

## Limits you should know about
- **Anyone with the link can use it.** Without accounts the site cannot confirm that a person is an IUBAT student or is really 18. To limit it to campus, host it so it is only reachable on the campus network, or add a shared access code later.
- A ban follows the browser's random id, so a determined person can get around it by clearing site data.
- Matching and online presence are held in memory, so run **one** server instance.

## Production
Build both parts with `npm run build`, serve `client/dist` as static files over HTTPS, run `node server/dist/index.js`, and set `CLIENT_ORIGIN` to your site address, `NODE_ENV=production`, `TRUST_PROXY=true` behind a proxy, and `VITE_API_URL` to your server address before building the client.

The earlier version with accounts, verification, communities and groups is kept in the `iubat-stranger-full` folder / the first zip.
