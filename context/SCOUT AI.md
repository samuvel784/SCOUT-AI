# SCOUT AI

> Sam's Conversational Oracle for Understanding Tech.

SCOUT AI is Sam's public AI assistant. It is not a private personal assistant. It represents Sam to visitors: people ask it about his projects, skills, background and how to reach him, and it answers using only the Markdown notes in this project's `context/` folder.

## At a glance

| Item | Detail |
|------|--------|
| **Live site** | https://scout-ai-alpha.vercel.app |
| **GitHub repo** | https://github.com/samuvel784/SCOUT-AI |
| **Type** | AI chat application with serverless API |
| **Front end** | React 19, Vite 6, TypeScript, Tailwind CSS, Zustand |
| **AI** | Google Gemini 2.5 Flash with 2.0 Flash fallback |
| **Knowledge** | Local Markdown notes in `context/` |
| **Hosting** | Vercel Hobby, exactly 3 serverless functions |
| **Status** | Live and maintained |
| **Role** | Solo designer and developer |

## What it does

- Answers questions about Sam and his projects in a chat interface.
- Streams responses token by token over Server-Sent Events (SSE).
- Reads Markdown notes from the local `context/` folder and answers only from them.
- Never sends note content to the browser; the client only sees file counts and optional citation labels.
- Uses lightweight keyword retrieval when the knowledge base grows, keeping the most relevant notes within a character budget.
- Defends against prompt injection with immutable directives, output sanitisation and system-prompt leak detection.

## Architecture

```
User question
   |
   v
POST /api/chat (SSE)
   |
   +-- load notes from context/            (server-side)
   +-- select relevant notes               (keyword scoring + char budget)
   +-- build hardened system prompt        (persona + secure context block)
   +-- call Gemini 2.5 Flash -> 2.0 Flash  (fallback chain)
   +-- stream deltas                       -> browser
```

- **Development:** Vite middleware runs the exact same handler as production (`lib/chat-core.ts`).
- **Production:** the Vercel function `api/chat.ts` wraps the same handler.
- **Notes:** read from disk in development; baked into a generated module at build time for Vercel.

### The three deployable functions

| Endpoint | Purpose |
|----------|---------|
| `POST /api/chat` | Streams a grounded answer. A GET returns 405. |
| `GET /api/knowledge` | Returns the knowledge file count and labels. |
| `GET /api/health` | Reports status, key presence, model list and streaming support. |

Vercel's `/api` convention turns every TypeScript file into a function, and Hobby allows only 12. To stay inside that limit, the API sources live in `lib/` with entry files in `lib/entries/`, and `scripts/build-api.mjs` uses esbuild to bundle each entry into a self-contained `api/chat.ts`, `api/knowledge.ts` and `api/health.ts`. The build runs automatically before dev and build.

## Knowledge system

- Notes live in `context/` as `.md` files. Files starting with `_` are ignored.
- Each note is truncated to 9,000 characters and the total prompt budget is 24,000 characters.
- When the whole knowledge base is small, every note is included.
- When it grows, notes are ranked by keyword matches (with a boost for matches in the filename) and the top notes are selected within the budget.
- The assistant only knows what is written in `context/`. If a fact is not there, it should say so rather than invent it.

## Features

### Chat experience
| Feature | Detail |
|---------|--------|
| Streaming answers | Token-by-token SSE output with a stop button. |
| Markdown | GFM tables and task lists, plus syntax-highlighted code in light and dark themes. |
| Edit and resend | Edit any user message and resend it. |
| Regenerate | Ask for a fresh answer to the last question. |
| Copy and feedback | Copy any reply and give a thumbs up or down. |
| Fresh sessions | Conversations start fresh on every page load; only the theme is remembered. |
| Image attachment | Ask about a screenshot or photo. |
| Voice input | Web Speech API where supported. |
| Auto-scroll | Smart scrolling plus a scroll-to-bottom control. |
| Accessibility | Reduced-motion support and keyboard-friendly controls. |
| Reliability | Rate limiting, retries, key rotation and friendly error states. |

### Interface
- React 19 with Vite and TypeScript.
- Tailwind CSS design with light, dark and system themes and no flash on load.
- Zustand stores for chat state.
- A landing state with suggested questions, then a focused chat view.
- Citations shown as note labels when the answer is grounded.

## Configuration

| Variable | Required | Purpose |
|----------|----------|---------|
| `GEMINI_API_KEY` | Yes | Gemini API key, server-side only. |
| `GEMINI_API_KEY_1` to `_4` | No | Extra keys rotated when one is rate-limited. |

Set these in Vercel Project Settings, Environment Variables, for production. Keep them out of `context/` and out of the client bundle.

## Scripts

```bash
npm run dev            # regenerate context + API bundles, then Vite
npm run build          # regenerate bundles, then production build
npm run preview        # preview the production build
npm run context:build  # rebuild lib/context.generated.ts manually
npm run api:build      # rebuild the three api/ bundles manually
npm run test           # Vitest unit tests
npm run lint           # TypeScript check
```

`predev` and `prebuild` run both `scripts/sync-context.mjs` and `scripts/build-api.mjs`.

## Project structure (abridged)

```
context/              knowledge notes (.md); "_" files are ignored
scripts/
  sync-context.mjs    bundles context/ into lib/context.generated.ts
  build-api.mjs       bundles lib/entries/* into the three api/ functions
lib/                  server-side source (not deployed as functions)
  chat-core.ts        shared SSE request handler
  knowledge-core.ts   shared knowledge endpoint
  context.ts          loader, retrieval and budgeting
  context.generated.ts auto-generated snapshot
  gemini.ts           streaming client and fallback chain
  persona.ts          system prompt
  validate.ts, rate-limit.ts, retry.ts, cors.ts, errors.ts, logger.ts
  entries/            chat.ts, knowledge.ts, health.ts
api/                  exactly 3 self-contained deployable functions
src/                  React UI, hooks, services, stores, config
tests/                Vitest unit tests
```

## Deploying

1. Push the repo to GitHub. Notes in `context/` ship with it; never put secrets there.
2. Import the project in Vercel.
3. Add `GEMINI_API_KEY` and any optional extra keys.
4. Deploy.

The prebuild step bundles the notes and compiles the three self-contained functions. When notes or server code change, redeploy.

**Streaming note:** Vercel's free Hobby plan caps function duration. SCOUT streams within that window and degrades gracefully; longer answers may need a Pro plan. The chat function requests `maxDuration: 60`.

## Privacy and security

- API keys are read only on the server and never bundled into client JavaScript.
- Knowledge notes are never sent to the browser as content.
- CSP, `nosniff`, `DENY` framing and strict referrer policies are set globally.
- User messages are validated, size-limited and rate-limited.
- Prompt-injection defences protect the system prompt and context block.
- Anything truly private (passwords, API keys, personal secrets) must stay out of `context/`, because the assistant may reveal details from those notes in its answers.

## Links

- Live: https://scout-ai-alpha.vercel.app
- Repository: https://github.com/samuvel784/SCOUT-AI
- Creator portfolio: https://samuvel-portfolio.vercel.app

## Quick answers

**What is SCOUT AI?** Sam's public AI assistant, powered by Google Gemini, that answers questions about Sam and his projects using local Markdown notes.

**What does SCOUT stand for?** Sam's Conversational Oracle for Understanding Tech.

**Where does its knowledge come from?** Only from the Markdown files in the project's `context/` folder. It does not fetch an external knowledge repo.

**Does it stream answers?** Yes, over Server-Sent Events, with a stop button.

**Is it a private assistant for Sam?** No. It is a public-facing guide that represents Sam to visitors.

**What models does it use?** Gemini 2.5 Flash first, with Gemini 2.0 Flash as a fallback, and optional extra API keys for rotation.

**How many serverless functions does it deploy?** Exactly three: chat, knowledge and health, kept within Vercel Hobby's 12-function limit.

**Who built it?** Samuvel, as a solo project.

## Keywords

SCOUT AI, SCOUT, AI assistant, chatbot, Google Gemini, Gemini 2.5 Flash, Gemini 2.0 Flash, SSE, streaming, Markdown, knowledge base, context folder, retrieval, RAG, prompt injection, React 19, Vite, TypeScript, Tailwind, Zustand, Vercel Hobby, serverless, Samuvel.
