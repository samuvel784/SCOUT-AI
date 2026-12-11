# Type Flow (TypeFlow)

> Structured practice, honest numbers.

Type Flow is a local-first typing trainer built with Next.js, React, TypeScript and Tailwind CSS. It has a fixed 15-stage curriculum of 240 original exercises, a shared metrics engine, and progress stored only in the browser. No accounts, no analytics, no ads, no leaderboards and no remote progress API.

## At a glance

| Item | Detail |
|------|--------|
| **Live site** | https://type-flow-puce.vercel.app |
| **GitHub repo** | https://github.com/samuvel784/type-flow |
| **Type** | Local-first web app |
| **Stack** | Next.js, React, TypeScript, Tailwind CSS, Zod |
| **Curriculum** | 15 stages, 16 exercises each, 240 exercises |
| **Status** | Live and maintained |
| **Role** | Solo designer and developer |

## Why it exists

Most typing sites are cluttered with ads, accounts and vague scores. Type Flow is deliberately narrow: a clear learning path, a small set of hand-authored exercises, and measurements that show exactly how each number was calculated. Progress stays on the device.

## Curriculum

| Item | Value |
|------|--------|
| Stages | 15 |
| Exercises per stage | 16 |
| Total exercises | 240 |
| Total words | 3,382 |
| Total characters | 18,764 |
| Unique normalized sentences | 348 of 348 |

Stages progress from home-row anchors through the full alphabet, common phrases, capitalisation, punctuation, numbers, symbols, sentences, paragraphs, practical text, advanced mixed formats and longer passages.

Each exercise declares a title, a practice objective, the target text, derived counts, skill tags, a content type, a difficulty derived from the stage, a review date and a Proprietary licence marker. An estimated duration assumes 30 WPM and is labelled a planning hint.

The content validator checks unique IDs, slugs, titles, normalized text and sentences, plus near-duplicate word sets (Jaccard of 0.90 or higher). It is a deterministic authoring check, not a plagiarism scan.

## How progress works

Progress is stored in localStorage under the versioned key `typeflow.progress.v1` and validated with Zod when read. At most 500 session records are kept. A second key, `typeflow.theme.v1`, stores light, dark or system.

| Rule | Detail |
|------|--------|
| Stage pass | At least 5 distinct exercises completed with 95%+ final-text accuracy and 90%+ keystroke accuracy. |
| Mastery | 10 distinct exercises with 98%+ final-text accuracy and 95%+ keystroke accuracy. |
| Unlocking | Only completed `curriculum` sessions unlock stages. |
| Free practice | Saved and counted in activity statistics, but never unlocks a stage. |
| Custom text | Saved and counted, but never unlocks a stage. |
| Timed out | Saved for history, but does not unlock a stage. |
| Data controls | Export progress as JSON, import a previous export, reset the journey while keeping preferences, or delete all local data. |

## Measurement definitions

All metrics come from one shared module and are used by the live display, the result dialog and stored records.

- **Entry event** - a grapheme inserted into the input and compared with the target. Backspace and Delete are not entry events.
- **Gross WPM** - (entry events / 5) / elapsed minutes.
- **Net WPM** - (correct entry events / 5) / elapsed minutes.
- **Keystroke accuracy** - correct entry events / all entry events, as a percentage. Fixing a character does not erase the original mistake.
- **Final-text accuracy** - correct positions in the final input / target length. Unfinished text counts against this.
- **Corrected mistakes** - wrong entry events at positions that are correct in the final text.
- **Uncorrected mistakes** - wrong entry events at positions still wrong in the final text.

The timer uses `performance.now()` and starts on the first inserted character. A countdown session finishes once with `time_expired`; completing the target finishes once with `completed`. Elapsed time is capped at the countdown limit so late callbacks cannot inflate duration.

Text is segmented into Unicode grapheme clusters. IME composition is handled with composition events; paste, cut and drop are blocked; strict mode blocks Backspace and Delete.

## App areas

| Area | What it offers |
|------|----------------|
| Home | Overview, progress snapshot and entry points. |
| Learn | The 15-stage curriculum with unlock rules and results. |
| Library | Browse and search exercises and stages. |
| Free practice | Practice sessions that do not unlock stages. |
| Custom | Paste your own text to practise. |
| Dashboard | Statistics, charts, export/import and reset. |
| Info pages | Privacy, cookies, help and about. |

## Tech stack

- Next.js with the App Router
- React and TypeScript
- Tailwind CSS
- Zod for progress validation
- Vitest for unit and integration tests
- Playwright for Chromium end-to-end tests
- ESLint and `tsc --noEmit` for quality checks
- Deployed on Vercel

## Project structure (abridged)

```
src/
  app/            routes: home, learn, practice, custom, library, info
  components/     typing engine, dashboard, library, UI primitives
  content/
    stages/       hand-authored exercises, one file per stage
    curriculum.ts stage definitions and thresholds
    catalog.ts    built catalog, totals, lookup helpers
    validate.ts   schema, duplicate and near-duplicate checks
  lib/
    typing/       segmentation, metrics, session state, timer, audio
    progress/     Zod schema, storage, statistics, React hook
e2e/              Playwright tests
scripts/          content validation and report generation
```

## Development

Requirements: Node.js 22.12 or newer, npm 11 or newer.

```bash
npm install
npm run dev            # http://localhost:3000
npm run build          # production build
npm run start          # serve the production build
npm run lint           # ESLint
npm run typecheck      # tsc --noEmit
npm test               # Vitest
npm run test:e2e       # Playwright (Chromium)
npm run validate:content
npm run report:content
```

Playwright starts a dev server on port 3100. Install Chromium once with `npx playwright install chromium`.

## Privacy and security

The app stores only two localStorage keys and sets no cookies. It loads no third-party scripts, fonts, images, analytics or advertising frames. The Next.js config adds a Content Security Policy that permits only same-origin code (with the inline allowances Next.js requires), plus `nosniff`, `X-Frame-Options: DENY`, a referrer policy and a restrictive permissions policy. There is no build-error suppression.

## Honest limitations

- Metrics are practice measurements, not certifications or professional assessments.
- Stage labels such as "Passed" and "Mastery" describe this app's own thresholds only.
- Sentence uniqueness checks cannot detect paraphrases that use different words.
- The end-to-end suite runs in Chromium only; Firefox and WebKit are not exercised.
- Abandoned attempts are not stored; only completed and timed-out sessions create records.
- Manual screen-reader testing, real IME hardware testing and a formal WCAG audit were not performed, though the UI was built to WCAG 2.2 AA expectations.
- Dashboard visualisations use only stored session data and show empty states until real sessions exist.

## Links

- Live: https://type-flow-puce.vercel.app
- Repository: https://github.com/samuvel784/type-flow
- Creator portfolio: https://samuvel-portfolio.vercel.app

## Quick answers

**What is Type Flow?** A local-first typing trainer with a fixed 15-stage curriculum of 240 original exercises and honest, clearly defined metrics.

**Does it need an account?** No. Progress is stored only in the browser.

**How many exercises are there?** 240 exercises across 15 stages, built from 3,382 words and 18,764 characters.

**How do I pass a stage?** Complete at least 5 distinct exercises with 95%+ final-text accuracy and 90%+ keystroke accuracy.

**What is the difference between gross and net WPM?** Gross WPM counts all entry events; net WPM counts only correct entry events.

**Does free practice unlock stages?** No. Only completed curriculum sessions unlock stages.

**Who built it?** Samuvel, as a solo project.

## Keywords

Type Flow, TypeFlow, typing trainer, typing practice, WPM, accuracy, keystroke accuracy, final-text accuracy, 15 stages, 240 exercises, curriculum, local-first, localStorage, Next.js, React, TypeScript, Tailwind, Zod, privacy, no accounts, Samuvel.
