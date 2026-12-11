# SCOUT AI

<div align="center">

![SCOUT AI](https://img.shields.io/badge/SCOUT-AI-000?style=for-the-badge&logo=robot&logoColor=white)
![React](https://img.shields.io/badge/React-19-61DAFB?style=flat-square&logo=react&logoColor=white)
![Vite](https://img.shields.io/badge/Vite-6-646CFF?style=flat-square&logo=vite&logoColor=white)
![TypeScript](https://img.shields.io/badge/TypeScript-5.8-3178C6?style=flat-square&logo=typescript&logoColor=white)
![Gemini](https://img.shields.io/badge/Gemini-2.5%20Flash-4285F4?style=flat-square&logo=google&logoColor=white)
![Vercel](https://img.shields.io/badge/Vercel-Deploy-black?style=flat-square&logo=vercel&logoColor=white)

**Sam's AI assistant — a public-facing guide that answers visitors' questions about Sam (the admin) and the projects he has built.**

</div>

---

## What SCOUT is

SCOUT is not Sam's private/personal assistant. It is a **public assistant that represents Sam**: users and visitors ask it about Sam's projects, skills, background, and how to reach him. It answers **only from Sam's own notes**, which live inside this project.

Key properties:

- **Grounded** — it reads Markdown notes from the local [`context/`](context) folder and answers from them.
- **No external knowledge repo** — nothing is fetched from GitHub; the notes ship with the project.
- **Server-side only** — note content is never sent to the browser. The client only receives file counts and optional note labels for grounding badges.
- **Streaming** — answers stream token-by-token over Server-Sent Events (SSE).
- **Lightweight retrieval** — only the most relevant notes are injected into the prompt when the knowledge base grows.

---

## Quick start

```bash
npm install
cp .env.example .env      # then add your Gemini API key
npm run dev
```

Open the URL Vite prints (usually http://localhost:5173).

### Add your knowledge

1. Create Markdown files in **`context/`**:

   ```
   context/
   ├── about-sam.md
   ├── projects.md
   ├── skills.md
   ├── faq.md
   └── contact.md
   ```

2. Write normal Markdown. `_`-prefixed files are ignored (use them for templates).
3. Restart the dev server to pick up new notes.
4. See [`context/_README.md`](context/_README.md) and [`context/_TEMPLATE.md`](context/_TEMPLATE.md).

> The assistant only knows what is in `context/`. Keep notes specific and up to date.

---

## How it works

```
User question
   │
   ▼
POST /api/chat (SSE)
   │
   ├─ load notes from context/  (server-side)
   ├─ select relevant notes      (keyword scoring + char budget)
   ├─ build hardened system prompt (persona + secure context block)
   ├─ call Gemini 2.5 Flash → 2.0 Flash fallback chain
   └─ stream deltas → browser
```

- **Dev**: Vite middleware runs the exact same handler (`lib/chat-core.ts`).
- **Production**: the Vercel function (`api/chat.ts`) wraps the same handler.
- **Notes**: read from disk in dev; baked into a generated module at build time for Vercel.
- **Prompt-injection defense**: immutable directives, output sanitization, and system-prompt leak detection.

---

## Features

- Streaming answers with a stop button
- Markdown rendering, GFM tables/task lists, syntax-highlighted code (light + dark themes)
- **Edit & resend** any user message, **regenerate** any answer
- Per-message copy and 👍/👎 feedback
- Conversations start fresh on every page load (only the theme is remembered)
- Light / Dark / System themes (no flash on load)
- Image attachment (ask about a screenshot or photo)
- Voice input (Web Speech API, where supported)
- Smart auto-scroll + scroll-to-bottom control
- Reduced-motion and keyboard accessibility support
- Rate limiting, retry/fallback, and friendly error states

---

## Project structure

```
SCOUT-AI/
├── context/                    # 📁 your knowledge notes (.md)
│   ├── _README.md              # setup guide (ignored by the loader)
│   └── _TEMPLATE.md            # copy + rename
├── scripts/
│   ├── sync-context.mjs        # bundles context/ into lib/context.generated.ts
│   └── build-api.mjs           # bundles lib/entries/* into the 3 api/ functions
├── lib/                        # server-side source (not deployed as functions)
│   ├── chat-core.ts            # shared request handler (SSE)
│   ├── knowledge-core.ts       # shared knowledge endpoint
│   ├── context.ts              # local loader + retrieval
│   ├── context.generated.ts    # auto-generated (do not edit)
│   ├── gemini.ts               # Gemini streaming/fallback client
│   ├── persona.ts              # system prompt
│   ├── validate.ts
│   ├── rate-limit.ts
│   ├── retry.ts
│   ├── cors.ts
│   ├── errors.ts
│   ├── logger.ts
│   └── entries/                # entry sources for the three functions
│       ├── chat.ts
│       ├── knowledge.ts
│       └── health.ts
├── api/                        # exactly 3 deployable Vercel functions
│   ├── chat.ts                 # auto-generated, self-contained bundle
│   ├── knowledge.ts            # auto-generated, self-contained bundle
│   └── health.ts               # auto-generated, self-contained bundle
├── src/
│   ├── components/             # UI components
│   ├── config/                 # app constants
│   ├── hooks/
│   ├── lib/                    # history normalization
│   ├── services/               # SSE client
│   └── store/                  # Zustand stores
├── tests/                      # Vitest unit tests
├── index.tsx                   # app entry
├── index.html
├── index.css
└── vite.config.ts
```

---

## Environment variables

| Variable | Required | Description |
|----------|----------|-------------|
| `GEMINI_API_KEY` | yes | Gemini API key (server-side only) |
| `GEMINI_API_KEY_1..4` | no | Extra keys rotated when one is rate-limited |

Set these in Vercel → Project Settings → Environment Variables for production.

---

## Scripts

```bash
npm run dev         # start dev server (regenerates context bundle first)
npm run build       # production build (regenerates context bundle first)
npm run preview     # preview the production build
npm run context:build  # manually rebuild the context bundle
npm run test        # run unit tests
npm run lint        # TypeScript check
```

---

## Deploy to Vercel

1. Push the repo to GitHub (your `context/` notes go with it — do not put secrets there).
2. Import the project in Vercel.
3. Add `GEMINI_API_KEY` (and optional extra keys) in Environment Variables.
4. Deploy.

The `prebuild` step (1) bundles `context/` into `lib/context.generated.ts` and (2) compiles the three self-contained files in `api/` from `lib/entries/`. This keeps `api/` at exactly **3 serverless functions**, inside Vercel Hobby's 12-function limit. When you change notes or server code, redeploy.

> **Streaming note:** Vercel's free (Hobby) plan caps function duration. SCOUT streams within that window and degrades gracefully; longer answers may need a Pro plan (the function requests `maxDuration: 60`).

---

## Privacy & security

- API keys are read only on the server and never bundled into client JavaScript.
- Knowledge notes live in `context/` and are never sent to the browser as content.
- CSP, `nosniff`, `DENY` framing, and referrer policies are set globally.
- User messages are validated, size-limited, and rate-limited.
- Keep anything truly private (passwords, API keys, personal secrets) **out of** `context/` — the assistant may reveal details from those notes in its answers.
