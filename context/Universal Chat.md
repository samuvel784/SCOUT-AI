# Universal Chat (Universal Chat Area)

> A friends-only, text-only chat built to run entirely on free tiers.

Universal Chat is a private community chat where people sign in with Google, add friends, and talk in a friends-only #general room or in one-to-one conversations. Conversations are cleared automatically every day at 3:00 AM IST.

## At a glance

| Item | Detail |
|------|--------|
| **Live site** | https://universal-chat-area.vercel.app |
| **GitHub repo** | https://github.com/samuvel784/Universal-Chat |
| **Type** | Full-stack web app |
| **Front end** | React + TypeScript + Vite, Tailwind CSS, Zustand, Dexie (IndexedDB) |
| **Back end** | Express + PostgreSQL (Supabase), JWT, Web Push |
| **Hosting** | Vercel Hobby, single serverless function |
| **Reset** | Daily at 3:00 AM IST (21:30 UTC) via pg_cron |
| **Status** | Live and maintained |
| **Role** | Solo designer and developer |

## What it is

A deliberately small social space for friends. It is text-only: no attachments of any kind. The goal is a calm chat that does not depend on paid realtime plans, and that wipes itself every day so nothing lingers forever.

## Feature highlights

### Chat
| Feature | Detail |
|---------|--------|
| Friends-only #general | One shared room, visible only to accepted friends. |
| Direct messages | One-to-one conversations. |
| Messages | Send, reply, edit and delete. |
| Reactions | Emoji reactions on messages. |
| No attachments | Text only by design. |
| Delivery | Direct conversations poll quickly while the tab is visible; #general refreshes on a short timer; both back off when the tab is hidden. |
| Unread counters | Per-conversation unread badges. |
| Offline cache | IndexedDB (Dexie) write-through cache of recent messages. |
| Daily reset | All messages are deleted every day at 3:00 AM IST. |
| Clear cache | A "Clear Chat Cache" control in Settings, Privacy. |

### Accounts and social
| Feature | Detail |
|---------|--------|
| Google sign-in | Signed session token issued by the API. |
| Friends | Friend requests, accept/decline, friend list and search. |
| Profiles | Display name, avatar and public six-digit account ID. |
| Account IDs | New accounts start at #000001; #000000 is reserved for the owner/admin. IDs are never chosen by the client. |
| Presence | A visible tab sends a heartbeat every 30 seconds; friends appear online while the heartbeat is under two minutes old. Users can appear offline on all devices. |
| Notifications | In-app feed plus Web Push to installed apps. |

### Safety and moderation
| Feature | Detail |
|---------|--------|
| Block | Prevent contact in both directions, enforced on the server. |
| Mute | Silence notifications without blocking messages. |
| Report | Submit a report for moderator review. |
| Support Center | Tickets with replies and statuses. |
| Admin dashboard | Overview, user search and suspension, report review, ticket handling and audited moderation history. Server-verified administrators only. |
| Policy acceptance | Terms, Privacy, Daily Chat Deletion, Community Guidelines and User Safety, versioned and recorded on the server. |

## Architecture

```
Browser (React + TypeScript + Vite)
  REST /api/*  ->  Express (server/app.ts)
                    -> services
                    -> repositories
                    -> PostgreSQL (Supabase)
  IndexedDB (Dexie): write-through cache of recent messages only
```

- `server/app.ts` builds the Express app from repository interfaces, so each feature is a service over an interface.
- Only `api/index.ts` lives in Vercel's `/api` folder, so the deployment creates a single serverless function (the Hobby plan allows 12).
- No browser Supabase key is shipped. Row Level Security is enabled on every table and no policy grants `anon` or `authenticated`, so the auto-generated Supabase REST API cannot read users or messages.
- Authorisation always uses the identity from the verified JWT, never IDs sent by the client. Admin rights come from the `ADMIN_EMAILS` allowlist checked on the server.
- The daily reset is a `pg_cron` job at 21:30 UTC. It deletes messages, zeroes unread counters and records a reset version. The app only reads its status through `GET /api/system/cleanup-status`.

## Free-tier design

The app is designed to run on Vercel Hobby plus Supabase Free. There is no Redis and no paid realtime subscription. Consider upgrading when:

- More than roughly 50 users are active at once, or polling load approaches the Supabase connection limits.
- The database grows past free storage or row limits (messages are deleted daily, so this is mostly reports, tickets and audit rows).
- Sub-second delivery or typing indicators are required.
- Background jobs beyond pg_cron or point-in-time recovery are needed.

## Environment variables

Frontend: `VITE_GOOGLE_CLIENT_ID`, `VITE_API_URL` (blank in production).

Backend:
| Variable | Purpose |
|----------|---------|
| `DATABASE_URL` | Supabase transaction pooler connection string (port 6543). |
| `JWT_SECRET` | Long random value; changing it signs everyone out. |
| `GOOGLE_CLIENT_ID` | Same OAuth client used by the frontend. |
| `CORS_ORIGIN` | Production origin, comma-separated if needed. |
| `ADMIN_EMAILS` | Comma-separated verified Google emails allowed to use `/api/admin`. Unset means nobody is an admin. |
| `POLICY_ENFORCEMENT` | `auto` (default), `strict` or `disabled`. |
| `DB_AUTO_MIGRATE` | `true` re-enables the legacy schema bootstrap. Off by default. |
| `VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY`, `VAPID_SUBJECT` | Optional Web Push keys for notifications while the installed app is closed. |

## Development

Requirements: Node.js 20+, a Postgres database and a Google OAuth client ID.

```bash
npm install
cp .env.example .env
npm run dev:api     # API on port 4000
npm run dev         # Vite on port 5173, proxies /api to 4000
```

Quality commands:
| Command | What it does |
|---------|--------------|
| `npm run typecheck` and `typecheck:api` | TypeScript checks. |
| `npm run lint` | ESLint. |
| `npm test` | Vitest frontend and API tests. |
| `npm run build` | Production build. |
| `npm run check` | Typecheck, lint, test and build together. |

Database-backed API tests run only when `TEST_DATABASE_URL` is set. The suite truncates tables and refuses non-local hosts, so always use a throwaway local database.

## Project structure (abridged)

```
api/          Vercel entry point; re-exports the server app (one function)
server/       Express app: routes, services, repositories, policy, db
src/          React app: pages, components, state, content, styles
supabase/     migrations
public/       service worker and static assets
```

## Privacy and policy

The policy text lives in `src/content/policies.ts` and its version must match `server/policy/versions.ts`; a test enforces this. Bump both when a material change requires users to accept again. The chat deletes messages daily and tells users so on the login and policy screens.

## Links

- Live: https://universal-chat-area.vercel.app
- Repository: https://github.com/samuvel784/Universal-Chat
- Creator portfolio: https://samuvel-portfolio.vercel.app

## Quick answers

**What is Universal Chat?** A friends-only, text-only chat with Google sign-in, a shared #general room, direct messages and a daily automatic reset.

**Are messages permanent?** No. All messages are deleted every day at 3:00 AM IST.

**Can I send photos or files?** No. The app is text-only by design, with no attachments of any kind.

**Does it use a paid realtime service?** No. It uses short polling with backoff on free tiers, plus an in-app feed and optional Web Push.

**How does sign-in work?** Google sign-in issues a signed session token. The API verifies the identity on every request.

**Who can be an admin?** Only emails listed in the server-side `ADMIN_EMAILS` allowlist.

**Who built it?** Samuvel, as a solo project.

## Keywords

Universal Chat, chat app, friends-only chat, Google sign-in, direct messages, #general, emoji reactions, blocking, reporting, moderation, support tickets, admin dashboard, daily reset, 3 AM IST, Supabase, PostgreSQL, Express, JWT, Web Push, polling, free tier, Vercel, Samuvel.
